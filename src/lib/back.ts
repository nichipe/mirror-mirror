/**
 * Provenienza di una pagina di dettaglio, passata nel link come `?da=...`, così il
 * pulsante "indietro" riporta dove si era (es. dalle statistiche al dettaglio del capo).
 */
export type BackTarget = { href: string; label: string };

const UUID = /^[0-9a-f-]{36}$/i;

/** Valore del parametro `da` per un link che parte da questa pagina. */
export const from = {
  today: "oggi",
  stats: "statistiche",
  outfit: (id: string) => `outfit-${id}`,
  item: (id: string) => `capo-${id}`,
};

/** Link con il parametro di provenienza. */
export const withFrom = (href: string, da?: string) => (da ? `${href}?da=${encodeURIComponent(da)}` : href);

export function backFrom(da: string | string[] | undefined, fallback: BackTarget): BackTarget {
  const v = typeof da === "string" ? da : undefined;
  if (v === from.today) return { href: "/", label: "Oggi" };
  if (v === from.stats) return { href: "/statistiche", label: "Statistiche" };
  if (v?.startsWith("outfit-") && UUID.test(v.slice(7))) return { href: `/outfit/${v.slice(7)}`, label: "Outfit" };
  if (v?.startsWith("capo-") && UUID.test(v.slice(5))) return { href: `/armadio/${v.slice(5)}`, label: "Capo" };
  return fallback;
}
