"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isoDay } from "@/lib/wear";

const inputSchema = z.object({
  day: z.enum(["today", "yesterday"]),
  outfitId: z.uuid().nullable(),
  itemIds: z.array(z.uuid()).max(30),
});

export type WearResult = { ok?: boolean; error?: string };

function refresh() {
  revalidatePath("/");
  revalidatePath("/statistiche");
  revalidatePath("/armadio", "layout");
  revalidatePath("/outfit", "layout");
}

/**
 * Registra cosa è stato indossato oggi (o ieri), sostituendo la registrazione dello stesso
 * giorno. Con solo `outfitId` si usano i capi dell'outfit.
 */
export async function logWear(input: z.input<typeof inputSchema>): Promise<WearResult> {
  await getCurrentProfile();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: "Richiesta non valida." };
  const { day, outfitId } = parsed.data;
  let itemIds = parsed.data.itemIds;

  const supabase = await createClient();
  if (itemIds.length === 0 && outfitId) {
    const { data } = await supabase.from("outfit_items").select("item_id").eq("outfit_id", outfitId);
    itemIds = (data ?? []).map((r) => r.item_id as string);
  }
  if (itemIds.length === 0) return { error: "Scegli almeno un capo." };

  const { error } = await supabase.rpc("log_wear", {
    p_worn_on: isoDay(day === "yesterday" ? -1 : 0),
    p_outfit_id: outfitId,
    p_item_ids: itemIds,
  });
  if (error) {
    console.error("Registrazione diario non riuscita", error.message);
    return { error: "Salvataggio non riuscito. Riprova." };
  }
  refresh();
  return { ok: true };
}

/** Cancella la registrazione di oggi (o di ieri). */
export async function clearWear(day: "today" | "yesterday"): Promise<void> {
  await getCurrentProfile();
  const supabase = await createClient();
  await supabase
    .from("wear_log")
    .delete()
    .eq("worn_on", isoDay(day === "yesterday" ? -1 : 0));
  refresh();
}
