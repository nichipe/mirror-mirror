import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";

/**
 * Destinazione del link nelle email di Supabase (conferma account, ecc.).
 *
 * Supporta due formati:
 * - template di default (`{{ .ConfirmationURL }}`): Supabase verifica l'email e poi
 *   reindirizza qui con `?code=` (oppure con `?error_code=` se il link è scaduto/già usato);
 * - template personalizzato con `?token_hash=&type=` (richiede SMTP custom su Supabase).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const to = (path: string) => NextResponse.redirect(new URL(path, origin));

  if (searchParams.get("error_code") || searchParams.get("error")) {
    return to("/login?error=link");
  }

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    return error ? to("/login?error=link") : to(next);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Se il link è stato aperto in un browser diverso da quello della registrazione
    // (es. Mail → Safari, mentre ti eri registrato dall'app installata) lo scambio fallisce,
    // ma a questo punto Supabase ha già confermato l'email: basta accedere.
    return error ? to("/login?confirmed=1") : to(next);
  }

  return to("/login?error=link");
}
