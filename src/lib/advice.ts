import "server-only";
import {
  ADVICE_OCCASIONS,
  OCCASION_FORMALITY,
  comboKey,
  seasonOf,
  suggest,
  type AdviceItem,
  type SavedOutfit,
} from "@/lib/advice-engine";
import { getCurrentProfile } from "@/lib/auth";
import type { Coords } from "@/lib/geo";
import { signPaths } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import type { Category, ColorId, Season } from "@/lib/wardrobe";
import { dayTemperature, getWeather, isRainy, type Weather } from "@/lib/weather";
import { daysSince, isoDay } from "@/lib/wear";

export type AdvicePiece = AdviceItem & { thumbUrl: string | null };

export type DailyAdvice =
  | { status: "no-weather" }
  | {
      status: "ok";
      weather: Weather;
      occasion: string;
      suggestions: {
        key: string;
        items: AdvicePiece[];
        outfit: { id: string; name: string } | null;
        reasons: string[];
      }[];
      /** Capi tra cui scegliere con "Cambia capo", per categoria (migliori prima). */
      alternatives: Record<Category, AdvicePiece[]>;
      /** Cosa manca nell'armadio per poter proporre qualcosa (null se nulla). */
      missing: string | null;
    };

/** Quanto indietro guardare gli scarti per non riproporre combinazioni simili. */
const FEEDBACK_DAYS = 60;

export const normalizeOccasion = (v: string | string[] | undefined) =>
  typeof v === "string" && ADVICE_OCCASIONS.includes(v) ? v : "Tutti i giorni";

export async function getDailyAdvice(coords: Coords, occasion: string): Promise<DailyAdvice> {
  await getCurrentProfile();
  const supabase = await createClient();
  const [weather, items, stats, feedback, outfits] = await Promise.all([
    getWeather(coords),
    supabase
      .from("items")
      .select(
        "id, name, category, subcategory, colors, pattern, material, seasons, warmth, formality, waterproof, favorite, thumb_path",
      )
      .is("archived_at", null),
    supabase.from("item_wear_stats").select("item_id, last_worn_on"),
    supabase
      .from("suggestion_feedback")
      .select("day, item_ids")
      .gte("day", isoDay(-FEEDBACK_DAYS))
      .order("created_at", { ascending: false }),
    supabase.from("outfits").select("id, name, occasion, favorite, outfit_items ( item_id )"),
  ]);
  if (!weather) return { status: "no-weather" };
  if (items.error) throw new Error(`Lettura armadio non riuscita: ${items.error.message}`);
  if (feedback.error) throw new Error(`Lettura riscontri non riuscita: ${feedback.error.message}`);

  const lastWorn = new Map((stats.data ?? []).map((s) => [s.item_id as string, s.last_worn_on as string]));
  type Row = Omit<AdviceItem, "daysSinceWorn" | "colors" | "seasons"> & {
    colors: ColorId[] | null;
    seasons: Season[] | null;
    thumb_path: string | null;
  };
  const rows = (items.data ?? []) as Row[];
  const adviceItems: (AdviceItem & { thumb_path: string | null })[] = rows.map((r) => {
    const last = lastWorn.get(r.id);
    return { ...r, colors: r.colors ?? [], seasons: r.seasons ?? [], daysSinceWorn: last ? daysSince(last) : null };
  });

  const today = isoDay();
  const ctx = {
    temp: dayTemperature(weather),
    rainy: isRainy(weather),
    rainChance: Math.round(weather.rainChance),
    season: seasonOf(Number(today.slice(5, 7)), coords.lat < 0),
    formality: OCCASION_FORMALITY[occasion] ?? 2,
    occasion,
    rejected: (feedback.data ?? []).map((f) => f.item_ids as string[]),
    rejectedToday: new Set((feedback.data ?? []).filter((f) => f.day === today).map((f) => comboKey(f.item_ids))),
    seed: `${today}|${occasion}`,
  };

  const saved: SavedOutfit[] = (
    (outfits.data ?? []) as unknown as {
      id: string;
      name: string;
      occasion: string | null;
      favorite: boolean;
      outfit_items: { item_id: string }[];
    }[]
  ).map((o) => ({ ...o, itemIds: o.outfit_items.map((i) => i.item_id) }));

  const { suggestions, alternatives } = suggest(adviceItems, saved, ctx);

  // URL firmati solo per i capi che servono davvero
  const byId = new Map(adviceItems.map((i) => [i.id, i]));
  const needed = new Set([
    ...suggestions.flatMap((s) => s.items.map((i) => i.id)),
    ...Object.values(alternatives).flat(),
  ]);
  const urls = await signPaths([...needed].map((id) => byId.get(id)?.thumb_path ?? null));
  const piece = (id: string): AdvicePiece => {
    const { thumb_path, ...item } = byId.get(id)!;
    return { ...item, thumbUrl: thumb_path ? (urls.get(thumb_path) ?? null) : null };
  };

  const cats = new Set(adviceItems.map((i) => i.category));
  const missing =
    cats.has("dress") || (cats.has("top") && cats.has("bottom"))
      ? null
      : "Aggiungi all'armadio almeno un capo «Sopra» e uno «Sotto» (oppure un abito) per ricevere i consigli.";

  return {
    status: "ok",
    weather,
    occasion,
    suggestions: suggestions.map((s) => ({ ...s, items: s.items.map((i) => piece(i.id)) })),
    alternatives: Object.fromEntries(Object.entries(alternatives).map(([c, ids]) => [c, ids.map(piece)])) as Record<
      Category,
      AdvicePiece[]
    >,
    missing,
  };
}
