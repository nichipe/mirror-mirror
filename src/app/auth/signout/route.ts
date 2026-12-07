import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Chiude la sessione e torna al login, propagando un eventuale codice d'errore. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const url = new URL("/login", request.nextUrl.origin);
  const error = request.nextUrl.searchParams.get("error");
  if (error && /^[a-z_]+$/.test(error)) url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}
