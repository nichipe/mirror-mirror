"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isoDay } from "@/lib/wear";

const idsSchema = z.array(z.uuid()).min(1).max(30);

/** "Scarta": la combinazione non viene più proposta oggi e pesa meno nei giorni seguenti. */
export async function rejectSuggestion(itemIds: string[]): Promise<{ error?: string }> {
  await getCurrentProfile();
  const parsed = idsSchema.safeParse(itemIds);
  if (!parsed.success) return { error: "Richiesta non valida." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("suggestion_feedback")
    .insert({ day: isoDay(), item_ids: [...new Set(parsed.data)], verdict: "rejected" });
  if (error) {
    console.error("Scarto del consiglio non riuscito", error.message);
    return { error: "Non è stato possibile scartare la proposta. Riprova." };
  }
  revalidatePath("/");
  return {};
}

/** Ripropone le combinazioni scartate oggi. */
export async function resetRejectedToday(): Promise<void> {
  await getCurrentProfile();
  const supabase = await createClient();
  await supabase.from("suggestion_feedback").delete().eq("day", isoDay());
  revalidatePath("/");
}
