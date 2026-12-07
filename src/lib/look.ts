/** Stile della pagina di accesso scelto dall'utente (salvato in un cookie per dispositivo). */
export const LOOK_COOKIE = "mm-look";
export const LOOKS = ["photo", "minimal"] as const;
export type Look = (typeof LOOKS)[number];
export const DEFAULT_LOOK: Look = "photo";

export function parseLook(value: string | undefined): Look {
  return (LOOKS as readonly string[]).includes(value ?? "") ? (value as Look) : DEFAULT_LOOK;
}
