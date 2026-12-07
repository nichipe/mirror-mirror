import "server-only";
import { cache } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { signPaths } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import type { Outfit, OutfitMode, PickerItem } from "@/lib/outfit";
import type { Category } from "@/lib/wardrobe";

const OUTFIT_SELECT = `
  id, name, occasion, favorite, mode, notes, created_at,
  outfit_items ( item_id, x, y, w, z, items ( name, category, thumb_path, archived_at ) )
`;

type Row = {
  id: string;
  name: string;
  occasion: string | null;
  favorite: boolean;
  mode: OutfitMode;
  notes: string | null;
  created_at: string;
  outfit_items: {
    item_id: string;
    x: number;
    y: number;
    w: number;
    z: number;
    items: { name: string; category: Category; thumb_path: string | null; archived_at: string | null } | null;
  }[];
};

/** Converte le righe del database in outfit con le miniature firmate. */
async function toOutfits(rows: Row[]): Promise<Outfit[]> {
  const urls = await signPaths(rows.flatMap((r) => r.outfit_items.map((p) => p.items?.thumb_path ?? null)));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    occasion: r.occasion,
    favorite: r.favorite,
    mode: r.mode,
    notes: r.notes,
    created_at: r.created_at,
    pieces: r.outfit_items
      .filter((p) => p.items)
      .map((p) => ({
        item_id: p.item_id,
        x: p.x,
        y: p.y,
        w: p.w,
        z: p.z,
        name: p.items!.name,
        category: p.items!.category,
        archived: Boolean(p.items!.archived_at),
        thumbUrl: p.items!.thumb_path ? (urls.get(p.items!.thumb_path) ?? null) : null,
      }))
      .sort((a, b) => a.z - b.z),
  }));
}

export async function listOutfits(filters: { occasion?: string; favorites?: boolean } = {}): Promise<Outfit[]> {
  await getCurrentProfile();
  const supabase = await createClient();
  let query = supabase.from("outfits").select(OUTFIT_SELECT).order("created_at", { ascending: false });
  if (filters.occasion) query = query.eq("occasion", filters.occasion);
  if (filters.favorites) query = query.eq("favorite", true);
  const { data, error } = await query;
  if (error) throw new Error(`Lettura outfit non riuscita: ${error.message}`);
  return toOutfits((data ?? []) as unknown as Row[]);
}

/** Occasioni usate negli outfit dell'utente (per i filtri). */
export async function listOutfitOccasions(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("outfits").select("occasion").not("occasion", "is", null);
  return [...new Set((data ?? []).map((r) => r.occasion as string))].sort((a, b) => a.localeCompare(b, "it"));
}

export const getOutfit = cache(async (id: string): Promise<Outfit | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await getCurrentProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.from("outfits").select(OUTFIT_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`Lettura outfit non riuscita: ${error.message}`);
  if (!data) return null;
  return (await toOutfits([data as unknown as Row]))[0];
});

/** Outfit che contengono un capo (per il dettaglio del capo). */
export async function listOutfitsWithItem(itemId: string): Promise<Outfit[]> {
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) return [];
  const supabase = await createClient();
  const { data: links } = await supabase.from("outfit_items").select("outfit_id").eq("item_id", itemId);
  const ids = (links ?? []).map((l) => l.outfit_id as string);
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("outfits")
    .select(OUTFIT_SELECT)
    .in("id", ids)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Lettura outfit non riuscita: ${error.message}`);
  return toOutfits((data ?? []) as unknown as Row[]);
}

/** Capi attivi dell'armadio, da proporre nell'editor degli outfit. */
export async function listPickerItems(): Promise<PickerItem[]> {
  await getCurrentProfile();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("id, name, category, subcategory, thumb_path, favorite")
    .is("archived_at", null)
    .order("favorite", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Lettura armadio non riuscita: ${error.message}`);
  const urls = await signPaths((data ?? []).map((i) => i.thumb_path));
  return (data ?? []).map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category as Category,
    subcategory: i.subcategory,
    thumbUrl: i.thumb_path ? (urls.get(i.thumb_path) ?? null) : null,
  }));
}
