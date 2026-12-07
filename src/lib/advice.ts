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
import type { SupabaseClient } from "@supabase/supabase-js";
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

type StoredItem = AdviceItem & { thumb_path: string | null };

/** Proposte del giorno senza immagini: le usa sia la home sia la notifica mattutina. */
export type AdviceCore =
  | { status: "no-weather" }
  | {
      status: "ok";
      weather: Weather;
      suggestions: {
        key: string;
        items: StoredItem[];
        outfit: { id: string; name: string } | null;
        reasons: string[];
      }[];
      alternatives: Record<Category, string[]>;
      byId: Map<string, StoredItem>;
      missing: boolean;
    };

/**
 * Calcola meteo e proposte. Con il client dell'utente valgono le regole RLS; il cron usa
 * il client con chiave segreta e passa `userId` per leggere solo i dati di quell'utente.
 */
export async function computeAdvice(
  supabase: SupabaseClient,
  coords: Coords,
  occasion: string,
  userId?: string,
): Promise<AdviceCore> {
  // Filtro sull'utente, comune a query di tabelle diverse (con la RLS è superfluo ma innocuo)
  const mine = <T>(q: T): T =>
    userId ? (q as unknown as { eq: (c: string, v: string) => T }).eq("user_id", userId) : q;
  const [weather, items, worn, feedback, outfits] = await Promise.all([
    getWeather(coords),
    mine(
      supabase
        .from("items")
        .select(
          "id, name, category, subcategory, colors, pattern, materials, seasons, warmth, formality, waterproof, favorite, thumb_path",
        )
        .is("archived_at", null),
    ),
    mine(supabase.from("wear_log").select("worn_on, wear_log_items ( item_id )")),
    mine(
      supabase
        .from("suggestion_feedback")
        .select("day, item_ids")
        .gte("day", isoDay(-FEEDBACK_DAYS))
        .order("created_at", { ascending: false }),
    ),
    mine(supabase.from("outfits").select("id, name, occasion, favorite, outfit_items ( item_id )")),
  ]);
  if (!weather) return { status: "no-weather" };
  if (items.error) throw new Error(`Lettura armadio non riuscita: ${items.error.message}`);
  if (worn.error) throw new Error(`Lettura diario non riuscita: ${worn.error.message}`);
  if (feedback.error) throw new Error(`Lettura riscontri non riuscita: ${feedback.error.message}`);

  // Ultimo giorno in cui è stato indossato ogni capo
  const lastWorn = new Map<string, string>();
  for (const w of (worn.data ?? []) as { worn_on: string; wear_log_items: { item_id: string }[] }[])
    for (const { item_id } of w.wear_log_items)
      if ((lastWorn.get(item_id) ?? "") < w.worn_on) lastWorn.set(item_id, w.worn_on);

  type Row = Omit<AdviceItem, "daysSinceWorn" | "colors" | "seasons"> & {
    colors: ColorId[] | null;
    seasons: Season[] | null;
    thumb_path: string | null;
  };
  const adviceItems: StoredItem[] = ((items.data ?? []) as Row[]).map((r) => {
    const last = lastWorn.get(r.id);
    return { ...r, colors: r.colors ?? [], seasons: r.seasons ?? [], daysSinceWorn: last ? daysSince(last) : null };
  });

  const today = isoDay();
  const fb = (feedback.data ?? []) as { day: string; item_ids: string[] }[];
  const ctx = {
    temp: dayTemperature(weather),
    rainy: isRainy(weather),
    rainChance: Math.round(weather.rainChance),
    season: seasonOf(Number(today.slice(5, 7)), coords.lat < 0),
    formality: OCCASION_FORMALITY[occasion] ?? 2,
    occasion,
    rejected: fb.map((f) => f.item_ids),
    rejectedToday: new Set(fb.filter((f) => f.day === today).map((f) => comboKey(f.item_ids))),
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

  const cats = new Set(adviceItems.map((i) => i.category));
  const missing = !(cats.has("dress") || (cats.has("top") && cats.has("bottom")));
  const byId = new Map(adviceItems.map((i) => [i.id, i]));
  const { suggestions, alternatives } = suggest(adviceItems, saved, ctx);
  return {
    status: "ok",
    weather,
    suggestions: suggestions.map((s) => ({ ...s, items: s.items.map((i) => byId.get(i.id)!) })),
    alternatives,
    byId,
    missing,
  };
}

export async function getDailyAdvice(coords: Coords, occasion: string): Promise<DailyAdvice> {
  await getCurrentProfile();
  const core = await computeAdvice(await createClient(), coords, occasion);
  if (core.status !== "ok") return core;
  const { weather, suggestions, alternatives, byId } = core;

  // URL firmati solo per i capi che servono davvero
  const needed = new Set([
    ...suggestions.flatMap((s) => s.items.map((i) => i.id)),
    ...Object.values(alternatives).flat(),
  ]);
  const urls = await signPaths([...needed].map((id) => byId.get(id)?.thumb_path ?? null));
  const piece = (id: string): AdvicePiece => {
    const { thumb_path, ...item } = byId.get(id)!;
    return { ...item, thumbUrl: thumb_path ? (urls.get(thumb_path) ?? null) : null };
  };

  return {
    status: "ok",
    weather,
    occasion,
    suggestions: suggestions.map((s) => ({ ...s, items: s.items.map((i) => piece(i.id)) })),
    alternatives: Object.fromEntries(Object.entries(alternatives).map(([c, ids]) => [c, ids.map(piece)])) as Record<
      Category,
      AdvicePiece[]
    >,
    missing: core.missing
      ? "Aggiungi all'armadio almeno un capo «Sopra» e uno «Sotto» (oppure un abito) per ricevere i consigli."
      : null,
  };
}
