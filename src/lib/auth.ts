import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { JwtPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { USERNAME_RE } from "@/lib/validation";

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  city: string | null;
};

const PROFILE_COLUMNS = "id, username, display_name, city";

/** Utente corrente (verificato) + profilo. Reindirizza al login se non autenticato. */
export const getCurrentProfile = cache(async (): Promise<Profile & { email?: string }> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", claims.sub)
    .maybeSingle();

  if (error) {
    // Errore di lettura (es. permessi/RLS): non proviamo a ricreare il profilo.
    console.error("Lettura del profilo non riuscita", { code: error.code, message: error.message });
    redirect("/auth/signout?error=profile");
  }

  const resolved = profile ?? (await createMissingProfile(claims));

  // Sessione valida ma profilo impossibile da creare: chiudiamo la sessione.
  // Un semplice redirect a /login creerebbe un ciclo, perché il proxy rimanda
  // a "/" chi è già autenticato.
  if (!resolved) redirect("/auth/signout?error=profile");

  return { ...resolved, email: claims.email as string | undefined };
});

/**
 * Ricrea il profilo se manca (es. utente registrato prima che esistesse il trigger
 * `on_auth_user_created`), usando lo username salvato nei metadati di registrazione.
 */
async function createMissingProfile(claims: JwtPayload): Promise<Profile | null> {
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const username = typeof meta.username === "string" ? meta.username.toLowerCase() : "";
  if (!USERNAME_RE.test(username)) return null;

  const { data, error } = await createAdminClient()
    .from("profiles")
    .insert({ id: claims.sub, username, display_name: username })
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    console.error("Impossibile creare il profilo mancante", error.message);
    return null;
  }
  return data;
}
