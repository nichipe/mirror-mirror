import "server-only";
import { cache } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  COLORS,
  COMMON_MATERIALS,
  STORAGE_BUCKET,
  type Category,
  type ColorId,
  type Item,
  type ItemSuggestions,
  type ItemWithImages,
  type Season,
} from "@/lib/wardrobe";

const SIGNED_URL_TTL = 60 * 60 * 24; // 24 ore
const SIGNED_URL_REUSE_MS = (SIGNED_URL_TTL - 60 * 60) * 1000; // riusa finché manca più di 1 ora

/**
 * URL firmati già generati, per percorso. Riusare lo stesso URL permette al browser di
 * tenere le foto in cache tra una schermata e l'altra (un URL nuovo a ogni visita le
 * farebbe riscaricare). I percorsi arrivano sempre da capi letti con i permessi
 * dell'utente, e contengono il suo id.
 */
const signedCache = new Map<string, { url: string; expires: number }>();

/** Firma i percorsi dello storage (bucket privato) in un'unica richiesta. */
export async function signPaths(paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const result = new Map<string, string>();
  const now = Date.now();
  const missing: string[] = [];
  for (const path of unique) {
    const cached = signedCache.get(path);
    if (cached && cached.expires > now) result.set(path, cached.url);
    else missing.push(path);
  }
  if (missing.length === 0) return result;

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrls(missing, SIGNED_URL_TTL);
  if (error || !data) {
    console.error("Firma URL immagini non riuscita", error?.message);
    return result;
  }
  if (signedCache.size > 5000) signedCache.clear();
  for (const d of data) {
    if (!d.path || !d.signedUrl) continue;
    result.set(d.path, d.signedUrl);
    signedCache.set(d.path, { url: d.signedUrl, expires: now + SIGNED_URL_REUSE_MS });
  }
  return result;
}

export type ItemFilters = {
  q?: string;
  category?: Category;
  archived?: boolean;
  color?: ColorId;
  season?: Season;
};

export async function listItems(filters: ItemFilters = {}): Promise<ItemWithImages[]> {
  await getCurrentProfile(); // garantisce l'autenticazione
  const supabase = await createClient();
  let query = supabase.from("items").select("*").order("created_at", { ascending: false });

  query = filters.archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.color) query = query.contains("colors", [filters.color]);
  if (filters.q) {
    // Rimuove i caratteri speciali della sintassi dei filtri PostgREST
    const term = filters.q.replace(/[%_,().*\\]/g, " ").trim();
    if (term) {
      query = query.or(`name.ilike.%${term}%,brand.ilike.%${term}%,subcategory.ilike.%${term}%`);
    }
  }

  const { data, error } = await query;
  if (error) throw new Error(`Lettura armadio non riuscita: ${error.message}`);
  let items = (data ?? []) as Item[];
  // Stagione: valgono anche i capi senza stagioni indicate (adatti a tutto l'anno)
  if (filters.season) {
    const season = filters.season;
    items = items.filter((i) => i.seasons.length === 0 || i.seasons.includes(season));
  }

  const urls = await signPaths(items.map((i) => i.thumb_path));
  return items.map((i) => ({
    ...i,
    thumbUrl: i.thumb_path ? (urls.get(i.thumb_path) ?? null) : null,
    imageUrl: null,
  }));
}

/** Colori presenti nei capi dell'utente (per proporre solo quelli nei filtri). */
export async function listUsedColors(): Promise<ColorId[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("colors");
  const used = new Set((data ?? []).flatMap((r) => r.colors as ColorId[]));
  return COLORS.filter((c) => used.has(c.id)).map((c) => c.id);
}

/** Numero di capi attivi e archiviati. */
export async function countItems(): Promise<{ active: number; archived: number }> {
  const supabase = await createClient();
  const [active, archived] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("items").select("id", { count: "exact", head: true }).not("archived_at", "is", null),
  ]);
  return { active: active.count ?? 0, archived: archived.count ?? 0 };
}

export const getItem = cache(async (id: string): Promise<ItemWithImages | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await getCurrentProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Lettura capo non riuscita: ${error.message}`);
  if (!data) return null;
  const item = data as Item;
  const main = item.cutout_path ?? item.photo_path;
  const urls = await signPaths([main, item.thumb_path]);
  return {
    ...item,
    imageUrl: main ? (urls.get(main) ?? null) : null,
    thumbUrl: item.thumb_path ? (urls.get(item.thumb_path) ?? null) : null,
  };
});

/** Valori distinti (senza distinzione di maiuscole), dal più usato; a pari uso in ordine alfabetico. */
function byFrequency(values: (string | null)[]): string[] {
  const counts = new Map<string, { label: string; n: number }>();
  for (const raw of values) {
    const v = raw?.trim();
    if (!v) continue;
    const key = v.toLowerCase();
    const entry = counts.get(key);
    if (entry) entry.n++;
    else counts.set(key, { label: v, n: 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, "it")).map((e) => e.label);
}

/** Marche e materiali già usati nei capi dell'utente (anche archiviati), da proporre nel modulo. */
export async function getItemSuggestions(): Promise<ItemSuggestions> {
  await getCurrentProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").select("brand, materials");
  if (error) {
    console.error("Lettura suggerimenti non riuscita", error.message);
    return { brands: [], materials: COMMON_MATERIALS };
  }
  const rows = data ?? [];
  const materials = byFrequency(rows.flatMap((r) => (r.materials as string[] | null) ?? []));
  const used = new Set(materials.map((m) => m.toLowerCase()));
  return {
    brands: byFrequency(rows.map((r) => r.brand)),
    materials: [...materials, ...COMMON_MATERIALS.filter((m) => !used.has(m.toLowerCase()))],
  };
}

/** URL firmato della foto originale (per modificare il capo partendo dalla foto). */
export async function getOriginalPhotoUrl(item: Item): Promise<string | null> {
  if (!item.photo_path) return null;
  const urls = await signPaths([item.photo_path]);
  return urls.get(item.photo_path) ?? null;
}
