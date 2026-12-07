import "server-only";
import { cache } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STORAGE_BUCKET, type Category, type Item, type ItemWithImages } from "@/lib/wardrobe";

const SIGNED_URL_TTL = 60 * 60; // 1 ora

/** Firma i percorsi dello storage (bucket privato) in un'unica richiesta. */
async function signPaths(paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_TTL);
  if (error || !data) {
    console.error("Firma URL immagini non riuscita", error?.message);
    return new Map();
  }
  const map = new Map<string, string>();
  for (const d of data) if (d.path && d.signedUrl) map.set(d.path, d.signedUrl);
  return map;
}

export type ItemFilters = {
  q?: string;
  category?: Category;
  archived?: boolean;
};

export async function listItems(filters: ItemFilters = {}): Promise<ItemWithImages[]> {
  await getCurrentProfile(); // garantisce l'autenticazione
  const supabase = await createClient();
  let query = supabase.from("items").select("*").order("created_at", { ascending: false });

  query = filters.archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.q) {
    // Rimuove i caratteri speciali della sintassi dei filtri PostgREST
    const term = filters.q.replace(/[%_,().*\\]/g, " ").trim();
    if (term) {
      query = query.or(`name.ilike.%${term}%,brand.ilike.%${term}%,subcategory.ilike.%${term}%`);
    }
  }

  const { data, error } = await query;
  if (error) throw new Error(`Lettura armadio non riuscita: ${error.message}`);
  const items = (data ?? []) as Item[];

  const urls = await signPaths(items.map((i) => i.thumb_path));
  return items.map((i) => ({
    ...i,
    thumbUrl: i.thumb_path ? (urls.get(i.thumb_path) ?? null) : null,
    imageUrl: null,
  }));
}

/** Numero di capi attivi e archiviati. */
export async function countItems(): Promise<{ active: number; archived: number }> {
  const supabase = await createClient();
  const [active, archived] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase
      .from("items")
      .select("id", { count: "exact", head: true })
      .not("archived_at", "is", null),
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

/** URL firmato della foto originale (per modificare il capo partendo dalla foto). */
export async function getOriginalPhotoUrl(item: Item): Promise<string | null> {
  if (!item.photo_path) return null;
  const urls = await signPaths([item.photo_path]);
  return urls.get(item.photo_path) ?? null;
}
