/** Tema scelto dall'utente (cookie per dispositivo). Senza scelta si segue il tema del sistema. */
export const THEME_COOKIE = "mm-theme";
export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Colore della barra di stato / del browser per ciascun tema. */
export const THEME_COLOR: Record<Theme, string> = { light: "#f3efe9", dark: "#12100e" };

export function parseTheme(value: string | undefined): Theme | undefined {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : undefined;
}
