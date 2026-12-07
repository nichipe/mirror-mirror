/**
 * Motore dei consigli del giorno: genera le combinazioni possibili dall'armadio e le ordina
 * con un punteggio (meteo, rotazione, occasione, colori, riscontri). Funzioni pure, senza
 * accesso ai dati: il caricamento è in `advice.ts`.
 */
import type { Category, ColorId, Season } from "@/lib/wardrobe";

export type AdviceItem = {
  id: string;
  name: string;
  category: Category;
  subcategory: string | null;
  colors: ColorId[];
  pattern: string | null;
  materials: string[];
  seasons: Season[];
  warmth: number;
  formality: number;
  waterproof: boolean;
  favorite: boolean;
  /** Giorni dall'ultima volta che è stato indossato (null = mai). */
  daysSinceWorn: number | null;
};

export type SavedOutfit = { id: string; name: string; occasion: string | null; favorite: boolean; itemIds: string[] };

export type AdviceContext = {
  /** Temperatura percepita di riferimento della giornata (°C). */
  temp: number;
  rainy: boolean;
  rainChance: number;
  season: Season;
  /** Formalità desiderata (1–5) e occasione scelta. */
  formality: number;
  occasion: string;
  /** Combinazioni scartate di recente (la più recente prima) e quelle scartate oggi. */
  rejected: string[][];
  rejectedToday: Set<string>;
  /** Cambia ogni giorno: a parità di punteggio le proposte variano. */
  seed: string;
};

export type Suggestion = {
  key: string;
  items: AdviceItem[];
  outfit: { id: string; name: string } | null;
  reasons: string[];
  score: number;
};

/** Formalità (1–5) associata a ogni occasione. */
export const OCCASION_FORMALITY: Record<string, number> = {
  "Tutti i giorni": 2,
  Lavoro: 3,
  "Tempo libero": 2,
  Sera: 3.5,
  Sport: 1,
  Cerimonia: 4.5,
  Viaggio: 2,
};
export const ADVICE_OCCASIONS = Object.keys(OCCASION_FORMALITY);

/** Ordine in cui mostrare i capi di una proposta. */
export const SLOT_ORDER: Category[] = ["outerwear", "top", "dress", "bottom", "shoes", "accessory"];

/** Chiave stabile di una combinazione (id ordinati). */
export const comboKey = (ids: string[]) => [...ids].sort().join("+");

/** Stagione del giorno (emisfero nord; invertita a sud dell'equatore). */
export function seasonOf(month: number, southern = false): Season {
  const north: Season[] = [
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
  ];
  const s = north[month - 1];
  if (!southern) return s;
  return ({ winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" } as const)[s];
}

/* ── Regole ────────────────────────────────────────────────────────────────── */

const NEUTRALS = new Set<ColorId>(["black", "white", "grey", "beige", "brown", "navy", "silver", "gold"]);
/** Coppie di colori accesi che stanno male insieme. */
const CLASHES: [ColorId, ColorId][] = [
  ["red", "pink"],
  ["red", "orange"],
  ["red", "purple"],
  ["orange", "pink"],
  ["orange", "purple"],
  ["green", "red"],
  ["yellow", "purple"],
  ["burgundy", "orange"],
  ["olive", "pink"],
];
const OPEN_SHOES = new Set(["Sandali", "Ballerine", "Décolleté"]);
const SUMMER_ONLY = new Set(["Shorts", "Canotta", "Sandali", "Top"]);
const HEAVY = new Set(["Piumino", "Cappotto", "Stivali", "Dolcevita"]);
const COLD_EXTRAS = ["Sciarpa", "Guanti", "Cappello"];

/** Distanza massima di punteggio dalla proposta migliore. */
const MAX_GAP = 6;

const isPatterned = (i: AdviceItem) => !!i.pattern && i.pattern !== "Tinta unita";

/** Calore complessivo (somma dei `warmth`) adatto alla temperatura. */
export const warmthNeed = (temp: number) => Math.min(13, Math.max(2, 2 + (24 - temp) / 2.2));

/** Numero pseudo-casuale in [0, 1) stabile per (seed, testo). */
function jitter(seed: string, text: string) {
  let h = 2166136261;
  for (const c of seed + text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10_000) / 10_000;
}

/** Capo chiaramente fuori luogo con la temperatura di oggi (es. shorts a 10°, piumino a 28°). */
export function unsuitable(i: AdviceItem, ctx: AdviceContext) {
  const sub = i.subcategory ?? "";
  if (ctx.temp < 16 && SUMMER_ONLY.has(sub)) return true;
  if (ctx.temp >= 26 && i.category !== "accessory" && (HEAVY.has(sub) || i.warmth >= 4)) return true;
  return false;
}

/** Punteggio del singolo capo, indipendente dagli altri capi della combinazione. */
export function itemScore(i: AdviceItem, ctx: AdviceContext): number {
  let s = 0;
  if (i.seasons.length > 0 && !i.seasons.includes(ctx.season)) s -= 3;
  s -= Math.abs(i.formality - ctx.formality) * 1.2;
  if (i.favorite) s += 0.4;

  // Rotazione: scarpe, capispalla e accessori si ripetono più volentieri
  const weight = i.category === "top" || i.category === "bottom" || i.category === "dress" ? 1 : 0.5;
  const d = i.daysSinceWorn;
  if (d === null || d > 30) s += 1.2 * weight;
  else if (d <= 1) s -= 7 * weight;
  else if (d <= 3) s -= 3.5 * weight;
  else if (d <= 6) s -= 1.5 * weight;

  // Temperatura
  const sub = i.subcategory ?? "";
  if (ctx.temp >= 24 && (i.warmth >= 4 || HEAVY.has(sub))) s -= 3;
  else if (ctx.temp >= 24 && i.warmth >= 3 && i.category !== "accessory") s -= 2;
  if (ctx.temp < 15 && SUMMER_ONLY.has(sub)) s -= 4;
  if (ctx.temp < 8 && i.warmth <= 1 && i.category !== "accessory") s -= 2;

  // Pioggia
  if (ctx.rainy) {
    if (i.category === "shoes" || i.category === "outerwear") s += i.waterproof ? 2 : 0;
    if (i.category === "shoes" && OPEN_SHOES.has(sub)) s -= 2.5;
    if (i.materials.some((m) => m.toLowerCase() === "camoscio")) s -= 2;
  }
  return s;
}

type Scored = { item: AdviceItem; score: number };

function colorScore(items: AdviceItem[]) {
  const accents = new Set(items.flatMap((i) => i.colors).filter((c) => !NEUTRALS.has(c)));
  let s = accents.size === 1 ? 1 : accents.size >= 3 ? -3 * (accents.size - 2) : 0;
  for (const [a, b] of CLASHES) if (accents.has(a) && accents.has(b)) s -= 2;
  const patterned = items.filter(isPatterned).length;
  if (patterned > 1) s -= 2.5 * (patterned - 1);
  return { score: s, accents: accents.size };
}

function warmthTotal(items: AdviceItem[]) {
  return items.reduce((t, i) => {
    if (i.category === "dress") return t + i.warmth * 1.7;
    if (i.category === "top" || i.category === "bottom" || i.category === "outerwear") return t + i.warmth;
    if (i.category === "accessory" && COLD_EXTRAS.includes(i.subcategory ?? "")) return t + 0.5;
    return t;
  }, 0);
}

/** Punteggio di una combinazione completa, con le motivazioni principali. */
export function comboScore(items: AdviceItem[], base: number, ctx: AdviceContext) {
  let s = base;
  const reasons: { weight: number; text: string }[] = [];
  const t = Math.round(ctx.temp);

  const diff = warmthTotal(items) - warmthNeed(ctx.temp);
  s -= diff < 0 ? 2.2 * -diff : 1.6 * diff;
  if (Math.abs(diff) <= 1.5) reasons.push({ weight: 2, text: `Calore giusto per ${t}°` });

  const outer = items.find((i) => i.category === "outerwear");
  if (!outer && ctx.temp < 12) s -= 6;
  if (ctx.rainy) {
    if (!outer) s -= 3;
    else if (outer.waterproof) {
      s += 2.5;
      reasons.push({ weight: 4, text: `${outer.name} impermeabile: pioggia al ${ctx.rainChance}%` });
    }
    const shoes = items.find((i) => i.category === "shoes");
    if (shoes?.waterproof) reasons.push({ weight: 3, text: `Scarpe adatte alla pioggia` });
  }

  const f = items.filter((i) => i.category !== "accessory").map((i) => i.formality);
  const spread = Math.max(...f) - Math.min(...f);
  if (spread > 2) s -= 2.5 * (spread - 2);

  const colors = colorScore(items);
  s += colors.score;
  if (colors.score >= 1) reasons.push({ weight: 1, text: "Un colore acceso su base neutra" });

  // Riscontri: combinazioni scartate (o quasi identiche) pesano meno
  const ids = new Set(items.map((i) => i.id));
  for (const r of ctx.rejected) {
    const shared = r.filter((id) => ids.has(id)).length;
    if (shared >= Math.max(2, Math.min(r.length, ids.size) - 1)) s -= 5;
    else if (shared >= 2) s -= 0.7 * (shared - 1);
  }

  const forgotten = items
    .filter((i) => i.category !== "accessory" && (i.daysSinceWorn === null || i.daysSinceWorn > 30))
    .sort((a, b) => (b.daysSinceWorn ?? 999) - (a.daysSinceWorn ?? 999))[0];
  if (forgotten) {
    reasons.push({
      weight: 2.5,
      text:
        forgotten.daysSinceWorn === null
          ? `Riscopri «${forgotten.name}»: non l'hai mai indossato`
          : `Riscopri «${forgotten.name}»: fermo da ${forgotten.daysSinceWorn} giorni`,
    });
  }

  s += jitter(ctx.seed, comboKey([...ids])) * 1.5;
  return { score: s, reasons };
}

/* ── Generazione ──────────────────────────────────────────────────────────── */

const top = (list: Scored[], n: number) => [...list].sort((a, b) => b.score - a.score).slice(0, n);

/** Le migliori `count` proposte, diverse tra loro, e i capi alternativi per categoria. */
export function suggest(items: AdviceItem[], outfits: SavedOutfit[], ctx: AdviceContext, count = 3) {
  const scored = items.map((item) => ({ item, score: itemScore(item, ctx) }));
  // I capi fuori luogo per il tempo di oggi si scartano, se nella categoria c'è altro
  const byCat = (c: Category) => {
    const all = scored.filter((s) => s.item.category === c);
    const fit = all.filter((s) => !unsuitable(s.item, ctx));
    return fit.length > 0 ? fit : all;
  };

  const tops = top(byCat("top"), 12);
  const bottoms = top(byCat("bottom"), 10);
  const dresses = top(byCat("dress"), 8);
  const outers = top(byCat("outerwear"), 6);
  const shoes = top(byCat("shoes"), 6);
  const accessories = byCat("accessory");

  // Con il freddo si aggiungono sciarpa (sotto i 10°) e guanti/cappello (sotto i 5°)
  const extras = (ctx.temp < 10 ? ["Sciarpa"] : []).concat(ctx.temp < 5 ? ["Guanti", "Cappello"] : []);
  const coldExtras = extras.flatMap((sub) =>
    top(
      accessories.filter((a) => a.item.subcategory === sub),
      1,
    ),
  );

  const outerOptions: (Scored | null)[] =
    ctx.temp >= 22 && !ctx.rainy ? [null] : ctx.temp < 12 || ctx.rainy ? outers : [null, ...outers];
  if (outerOptions.length === 0) outerOptions.push(null);
  const shoeOptions: (Scored | null)[] = shoes.length > 0 ? shoes : [null];

  const bases: Scored[][] = [...tops.flatMap((t) => bottoms.map((b) => [t, b])), ...dresses.map((d) => [d])];

  type Candidate = Suggestion & { ids: Set<string>; baseKey: string };
  const candidates: Candidate[] = [];
  const push = (parts: Scored[], outfit: SavedOutfit | null) => {
    const list = parts.map((p) => p.item);
    const key = comboKey(list.map((i) => i.id));
    if (ctx.rejectedToday.has(key)) return;
    const base = (parts.reduce((t, p) => t + p.score, 0) / Math.max(1, parts.length)) * 3;
    const { score, reasons } = comboScore(list, base, ctx);
    let bonus = 0;
    if (outfit) {
      bonus = 1 + (outfit.favorite ? 1 : 0) + (outfit.occasion === ctx.occasion ? 1.5 : 0);
      reasons.push({ weight: 3.5, text: `Il tuo outfit «${outfit.name}»` });
    }
    candidates.push({
      key,
      items: [...list].sort((a, b) => SLOT_ORDER.indexOf(a.category) - SLOT_ORDER.indexOf(b.category)),
      outfit: outfit && { id: outfit.id, name: outfit.name },
      reasons: reasons
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 2)
        .map((r) => r.text),
      score: score + bonus,
      ids: new Set(list.map((i) => i.id)),
      baseKey: list
        .filter((i) => i.category === "top" || i.category === "bottom" || i.category === "dress")
        .map((i) => i.id)
        .sort()
        .join("+"),
    });
  };

  for (const base of bases)
    for (const outer of outerOptions)
      for (const shoe of shoeOptions)
        push([...base, ...(outer ? [outer] : []), ...(shoe ? [shoe] : []), ...coldExtras], null);

  // Outfit salvati, se tutti i capi sono ancora nell'armadio
  const byId = new Map(scored.map((s) => [s.item.id, s]));
  for (const o of outfits) {
    const parts = o.itemIds.map((id) => byId.get(id));
    if (parts.length === 0 || parts.some((p) => !p)) continue;
    const cats = new Set(parts.map((p) => p!.item.category));
    if (!cats.has("dress") && !(cats.has("top") && cats.has("bottom"))) continue;
    push(parts as Scored[], o);
  }

  // Scelta golosa: ogni proposta successiva deve differire dalle precedenti, ma senza
  // scendere troppo sotto la migliore (meglio meno proposte che proposte sbagliate)
  const floor = Math.max(...candidates.map((c) => c.score)) - MAX_GAP;
  const picked: Candidate[] = [];
  while (picked.length < count) {
    let best: Candidate | null = null;
    let bestScore = -Infinity;
    for (const c of candidates) {
      if (c.score < floor || picked.some((p) => p.key === c.key)) continue;
      let adj = c.score;
      for (const p of picked) {
        let shared = 0;
        for (const id of c.ids)
          if (p.ids.has(id) && !c.items.find((i) => i.id === id && i.category === "shoes")) shared++;
        adj -= 2 * shared + (p.baseKey === c.baseKey ? 4 : 0);
      }
      if (adj > bestScore) {
        bestScore = adj;
        best = c;
      }
    }
    if (!best) break;
    picked.push(best);
  }

  // Capi alternativi per "Cambia capo", migliori prima
  const alternatives = Object.fromEntries(
    SLOT_ORDER.map((c) => [c, top(byCat(c), 10).map((s) => s.item.id)]),
  ) as Record<Category, string[]>;

  return {
    suggestions: picked.map(({ key, items, outfit, reasons, score }) => ({ key, items, outfit, reasons, score })),
    alternatives,
  };
}
