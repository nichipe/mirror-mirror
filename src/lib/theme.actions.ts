"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

/** Salva il tema scelto. Il cambio a schermo avviene già sul client (ThemeToggle). */
export async function setTheme(value: string) {
  const theme = parseTheme(value);
  if (!theme) return;
  (await cookies()).set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
