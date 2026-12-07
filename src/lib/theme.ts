/** Tema scelto dall'utente (cookie per dispositivo). Senza scelta si segue il tema del sistema. */
export const THEME_COOKIE = "mm-theme";
export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export function parseTheme(value: string | undefined): Theme | undefined {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : undefined;
}
