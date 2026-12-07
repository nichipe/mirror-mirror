import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client con chiave segreta: bypassa la RLS.
 * Usarlo solo lato server e solo per operazioni mirate (es. risolvere username → email).
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
