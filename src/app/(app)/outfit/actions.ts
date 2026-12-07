"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { outfitInputSchema, type OutfitInput } from "@/lib/outfit";
import { createClient } from "@/lib/supabase/server";

export type OutfitFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Crea o aggiorna un outfit con la composizione dei suoi capi. */
export async function saveOutfit(input: OutfitInput): Promise<OutfitFormState> {
  await getCurrentProfile();
  const parsed = outfitInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { error: fieldErrors.pieces ?? "Controlla i campi evidenziati.", fieldErrors };
  }
  const { id: existingId, pieces, ...fields } = parsed.data;
  // Un capo una sola volta per outfit
  const unique = [...new Map(pieces.map((p) => [p.item_id, p])).values()];

  const supabase = await createClient();
  let id = existingId;

  if (id) {
    const { data, error } = await supabase.from("outfits").update(fields).eq("id", id).select("id");
    if (error || !data?.length) {
      if (error) console.error("Modifica outfit non riuscita", error.message);
      return { error: data && !data.length ? "Outfit non trovato." : "Salvataggio non riuscito. Riprova." };
    }
    const { error: delError } = await supabase.from("outfit_items").delete().eq("outfit_id", id);
    if (delError) {
      console.error("Aggiornamento capi outfit non riuscito", delError.message);
      return { error: "Salvataggio non riuscito. Riprova." };
    }
  } else {
    id = crypto.randomUUID();
    const { error } = await supabase.from("outfits").insert({ id, ...fields });
    if (error) {
      console.error("Creazione outfit non riuscita", error.message);
      return { error: "Salvataggio non riuscito. Riprova." };
    }
  }

  const { error: itemsError } = await supabase
    .from("outfit_items")
    .insert(unique.map((p) => ({ outfit_id: id, ...p })));
  if (itemsError) {
    console.error("Salvataggio capi outfit non riuscito", itemsError.message);
    if (!existingId) await supabase.from("outfits").delete().eq("id", id);
    return { error: "Salvataggio non riuscito: uno dei capi non è più disponibile. Riprova." };
  }

  revalidatePath("/outfit");
  revalidatePath("/armadio", "layout");
  redirect(`/outfit/${id}`);
}

export async function setOutfitFavorite(id: string, favorite: boolean) {
  await getCurrentProfile();
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  await supabase.from("outfits").update({ favorite }).eq("id", id);
  revalidatePath("/outfit");
  revalidatePath(`/outfit/${id}`);
}

export async function deleteOutfit(id: string) {
  await getCurrentProfile();
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("outfits").delete().eq("id", id);
  if (error) throw new Error("Eliminazione non riuscita.");
  revalidatePath("/outfit");
  revalidatePath("/armadio", "layout");
  redirect("/outfit");
}
