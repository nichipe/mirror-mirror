import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  city: string | null;
};

/** Utente corrente (verificato) + profilo. Reindirizza al login se non autenticato. */
export const getCurrentProfile = cache(async (): Promise<Profile & { email?: string }> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name, city")
    .eq("id", claims.sub)
    .single();

  if (!profile) redirect("/login");
  return { ...profile, email: claims.email as string | undefined };
});
