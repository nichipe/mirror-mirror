"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { GEO_COOKIE, parseGeo } from "@/lib/geo";
import { createAdminClient } from "@/lib/supabase/admin";

const subscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/**
 * Registra (o aggiorna) l'iscrizione alle notifiche di questo dispositivo, con l'ultima
 * posizione nota per il meteo. Si usa il client con chiave segreta perché lo stesso
 * dispositivo può passare da un account all'altro: l'iscrizione segue chi è collegato.
 */
export async function savePushSubscription(input: unknown): Promise<{ error?: string }> {
  const profile = await getCurrentProfile();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return { error: "Iscrizione non valida." };
  const geo = parseGeo((await cookies()).get(GEO_COOKIE)?.value);

  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      {
        user_id: profile.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        lat: geo?.lat ?? null,
        lon: geo?.lon ?? null,
      },
      { onConflict: "endpoint" },
    );
  if (error) {
    console.error("Salvataggio iscrizione notifiche non riuscito", error.message);
    return { error: "Non è stato possibile attivare la notifica. Riprova." };
  }
  return {};
}

/** Toglie l'iscrizione alle notifiche di questo dispositivo. */
export async function deletePushSubscription(endpoint: string): Promise<void> {
  const profile = await getCurrentProfile();
  if (typeof endpoint !== "string" || endpoint.length > 1000) return;
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", profile.id);
}
