export const USERNAME_RE = /^[a-z0-9_.]{3,30}$/;
export const PASSWORD_MIN = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function validateSignup(input: {
  username: string;
  email: string;
  password: string;
  confirm: string;
}) {
  const errors: Partial<Record<keyof typeof input, string>> = {};
  if (!USERNAME_RE.test(input.username)) {
    errors.username = "3–30 caratteri: lettere minuscole, numeri, punto o underscore.";
  }
  if (!EMAIL_RE.test(input.email)) errors.email = "Inserisci un'email valida.";
  if (input.password.length < PASSWORD_MIN) {
    errors.password = `Almeno ${PASSWORD_MIN} caratteri.`;
  }
  if (input.password !== input.confirm) errors.confirm = "Le password non coincidono.";
  return errors;
}

/** Evita open redirect: accetta solo percorsi interni. */
export function safeNext(value: FormDataEntryValue | string | null | undefined) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/";
}
