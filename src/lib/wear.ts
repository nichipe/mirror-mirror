import "server-only";
import { getCurrentProfile } from "@/lib/auth";
import { signPaths } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/wardrobe";

/** Fuso orario usato per decidere che giorno è "oggi". */
const TIME_ZONE = "Europe/Rome";

/** Data (AAAA-MM-GG) di oggi, o di `offset` giorni prima/dopo, nel fuso dell'app. */
export function isoDay(offset = 0): string {
  const d = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);
}

/** Giorni trascorsi da una data AAAA-MM-GG a oggi. */
export function daysSince(day: string): number {
  return Math.round((Date.parse(isoDay()) - Date.parse(day)) / 86_400_000);
}

export type WornPiece = { id: string; name: string; category: Category; thumbUrl: string | null };

export type WearEntry = {
  id: string;
  worn_on: string;
  outfit: { id: string; name: string } | null;
  items: WornPiece[];
};

/** Cosa è stato indossato in un giorno (null se non registrato). */
export async function getWearOn(day: string): Promise<WearEntry | null> {
  await getCurrentProfile();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wear_log")
    .select("id, worn_on, outfits ( id, name ), wear_log_items ( items ( id, name, category, thumb_path ) )")
    .eq("worn_on", day)
    .maybeSingle();
  if (error) throw new Error(`Lettura diario non riuscita: ${error.message}`);
  if (!data) return null;

  const row = data as unknown as {
    id: string;
    worn_on: string;
    outfits: { id: string; name: string } | null;
    wear_log_items: { items: { id: string; name: string; category: Category; thumb_path: string | null } | null }[];
  };
  const items = row.wear_log_items.flatMap((w) => (w.items ? [w.items] : []));
  const urls = await signPaths(items.map((i) => i.thumb_path));
  return {
    id: row.id,
    worn_on: row.worn_on,
    outfit: row.outfits,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      thumbUrl: i.thumb_path ? (urls.get(i.thumb_path) ?? null) : null,
    })),
  };
}

export type ItemWear = { count: number; lastWornOn: string | null };

/** Quante volte e l'ultima volta che un capo è stato indossato. */
export async function getItemWear(itemId: string): Promise<ItemWear> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("item_wear_stats")
    .select("wear_count, last_worn_on")
    .eq("item_id", itemId)
    .maybeSingle();
  return { count: data?.wear_count ?? 0, lastWornOn: data?.last_worn_on ?? null };
}

export type StatItem = WornPiece & { count: number; lastWornOn: string | null; createdAt: string };

export type WardrobeStats = {
  daysLogged: number;
  activeItems: number;
  wornItems: number;
  mostWorn: StatItem[];
  leastWorn: StatItem[];
  forgotten: StatItem[];
  forgottenTotal: number;
};

/** Dopo quanti giorni senza essere indossato un capo è "dimenticato". */
export const FORGOTTEN_AFTER_DAYS = 30;

export async function getWardrobeStats(): Promise<WardrobeStats> {
  await getCurrentProfile();
  const supabase = await createClient();
  const [items, stats, days] = await Promise.all([
    supabase.from("items").select("id, name, category, thumb_path, created_at").is("archived_at", null),
    supabase.from("item_wear_stats").select("item_id, wear_count, last_worn_on"),
    supabase.from("wear_log").select("id", { count: "exact", head: true }),
  ]);
  if (items.error) throw new Error(`Lettura armadio non riuscita: ${items.error.message}`);
  if (stats.error) throw new Error(`Lettura statistiche non riuscita: ${stats.error.message}`);

  const byItem = new Map((stats.data ?? []).map((s) => [s.item_id as string, s]));
  const all = (items.data ?? []).map((i) => {
    const s = byItem.get(i.id);
    return {
      id: i.id,
      name: i.name,
      category: i.category as Category,
      thumb_path: i.thumb_path as string | null,
      createdAt: i.created_at as string,
      count: (s?.wear_count as number | undefined) ?? 0,
      lastWornOn: (s?.last_worn_on as string | undefined) ?? null,
    };
  });

  const worn = all.filter((i) => i.count > 0);
  const mostWorn = [...worn].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "it")).slice(0, 5);
  const mostIds = new Set(mostWorn.map((i) => i.id));
  const leastWorn = [...worn]
    .filter((i) => !mostIds.has(i.id))
    .sort((a, b) => a.count - b.count || (a.lastWornOn ?? "").localeCompare(b.lastWornOn ?? ""))
    .slice(0, 5);
  // Mai indossati, o non indossati da più di FORGOTTEN_AFTER_DAYS giorni; i più "vecchi" prima
  const forgottenAll = all
    .filter((i) => (i.lastWornOn ? daysSince(i.lastWornOn) > FORGOTTEN_AFTER_DAYS : true))
    .sort((a, b) => (a.lastWornOn ?? a.createdAt.slice(0, 10)).localeCompare(b.lastWornOn ?? b.createdAt.slice(0, 10)));
  const forgotten = forgottenAll.slice(0, 12);

  const shown = [...mostWorn, ...leastWorn, ...forgotten];
  const urls = await signPaths(shown.map((i) => i.thumb_path));
  const withUrl = (list: typeof all): StatItem[] =>
    list.map(({ thumb_path, ...i }) => ({ ...i, thumbUrl: thumb_path ? (urls.get(thumb_path) ?? null) : null }));

  return {
    daysLogged: days.count ?? 0,
    activeItems: all.length,
    wornItems: worn.length,
    mostWorn: withUrl(mostWorn),
    leastWorn: withUrl(leastWorn),
    forgotten: withUrl(forgotten),
    forgottenTotal: forgottenAll.length,
  };
}
