/**
 * Motore dei consigli del giorno: genera le combinazioni possibili dall'armadio e le ordina
 * con un punteggio (meteo, rotazione, occasione, colori, riscontri). Funzioni pure, senza
 * accesso ai dati: il caricamento è in `advice.ts`.
 */
import { categoryLabel, isLayerTop, type Category, type ColorId, type Season } from "@/lib/wardrobe";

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
  "Tempo libero": 1.5,
  Sera: 3.5,
  Sport: 1,
  Cerimonia: 4.5,
  Viaggio: 2,
};
export const ADVICE_OCCASIONS = Object.keys(OCCASION_FORMALITY);

/**
 * Stile tipico (1–5) di ogni tipo di capo: si usa quando l'utente ha lasciato lo Stile al
 * valore predefinito (2), così le occasioni funzionano anche senza impostarlo capo per capo.
 */
const TYPE_FORMALITY: Record<string, number> = {
  // Sopra
  "t-shirt": 1.5, canotta: 1, top: 2, polo: 2, camicia: 3, maglione: 2, cardigan: 2.5, felpa: 1, dolcevita: 3,
  // Sotto
  jeans: 2, pantaloni: 3, chino: 2.5, gonna: 3, shorts: 1, leggings: 1, "pantaloni tuta": 1,
  // Abiti
  vestito: 3, "tuta intera": 2, completo: 4, "abito da cerimonia": 5,
  // Capispalla
  giacca: 3, blazer: 4, cappotto: 3.5, piumino: 2, trench: 3.5, impermeabile: 2, giubbotto: 2, gilet: 2.5,
  // Scarpe
  sneakers: 1.5, stivali: 2.5, stivaletti: 3, mocassini: 3, stringate: 4, "décolleté": 4, sandali: 1.5, ballerine: 2.5,
  // Accessori
  cravatta: 4.5, zaino: 1.5,
};
const DEFAULT_FORMALITY = 2;

const typeOf = (i: AdviceItem) => (i.subcategory ?? "").trim().toLowerCase();

/** Stile del capo: quello scelto dall'utente oppure, se lasciato al predefinito, quello tipico del tipo. */
export const formalityOf = (i: AdviceItem) =>
  i.formality === DEFAULT_FORMALITY ? (TYPE_FORMALITY[typeOf(i)] ?? i.formality) : i.formality;

/** Tipi di capo da preferire o da evitare per ogni occasione (minuscolo). */
const OCCASION_RULES: Record<string, { prefer: string[]; avoid: string[]; reason: string }> = {
  Lavoro: {
    prefer: ["camicia", "polo", "pantaloni", "chino", "blazer", "mocassini", "stringate", "cardigan"],
    avoid: ["canotta", "shorts", "pantaloni tuta", "leggings", "felpa", "sandali", "tuta intera"],
    reason: "Adatto al lavoro",
  },
  "Tempo libero": {
    prefer: ["jeans", "t-shirt", "felpa", "sneakers", "polo", "shorts", "giubbotto"],
    avoid: ["completo", "abito da cerimonia", "stringate", "cravatta", "décolleté"],
    reason: "Comodo per il tempo libero",
  },
  Sera: {
    prefer: ["vestito", "camicia", "blazer", "décolleté", "stivaletti", "dolcevita", "gonna"],
    avoid: ["pantaloni tuta", "leggings", "felpa", "zaino", "shorts", "canotta"],
    reason: "Giusto per la sera",
  },
  Sport: {
    prefer: ["pantaloni tuta", "leggings", "sneakers", "felpa", "t-shirt", "canotta", "shorts", "zaino"],
    avoid: [
      "camicia", "stringate", "mocassini", "décolleté", "ballerine", "stivaletti", "blazer", "cappotto",
      "trench", "completo", "abito da cerimonia", "vestito", "cravatta", "gonna", "jeans",
    ],
    reason: "Pronto per lo sport",
  },
  Cerimonia: {
    prefer: ["completo", "abito da cerimonia", "camicia", "blazer", "stringate", "décolleté", "cravatta", "vestito"],
    avoid: [
      "t-shirt", "canotta", "felpa", "shorts", "leggings", "pantaloni tuta", "sneakers", "sandali", "jeans",
      "zaino", "piumino", "giubbotto",
    ],
    reason: "Elegante per la cerimonia",
  },
  Viaggio: {
    prefer: ["jeans", "chino", "sneakers", "t-shirt", "felpa", "cardigan", "zaino", "leggings"],
    avoid: ["décolleté", "stringate", "completo", "abito da cerimonia", "cravatta", "ballerine"],
    reason: "Comodo per il viaggio",
  },
};

const prefersType = (i: AdviceItem, occasion: string) =>
  OCCASION_RULES[occasion]?.prefer.includes(typeOf(i)) ?? false;
/** Capo fuori luogo per l'occasione (es. sneakers a una cerimonia, camicia per lo sport). */
export const avoidedFor = (i: AdviceItem, occasion: string) =>
  OCCASION_RULES[occasion]?.avoid.includes(typeOf(i)) ?? false;

/**
 * Posto di un capo nella proposta: come la categoria, ma i capi "Sopra" sono divisi tra
 * base (`top`: t-shirt, canotta, camicia…) e strato caldo (`layer`: maglione, felpa, cardigan).
 */
export type Slot = Category | "layer";

/** Ordine in cui mostrare i capi di una proposta. */
export const SLOT_ORDER: Slot[] = ["outerwear", "layer", "top", "dress", "bottom", "shoes", "accessory"];

export const slotOf = (i: { category: Category; subcategory: string | null }): Slot =>
  isLayerTop(i) ? "layer" : i.category;

export const slotLabel = (s: Slot) => (s === "layer" ? "Strato" : categoryLabel(s));

const bySlot = (a: AdviceItem, b: AdviceItem) => SLOT_ORDER.indexOf(slotOf(a)) - SLOT_ORDER.indexOf(slotOf(b));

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
  s -= Math.abs(formalityOf(i) - ctx.formality) * 1.5;
  if (prefersType(i, ctx.occasion)) s += 1.5;
  if (avoidedFor(i, ctx.occasion)) s -= 5;
  // In viaggio conta poter affrontare il tempo che si trova
  if (ctx.occasion === "Viaggio" && i.waterproof && (i.category === "outerwear" || i.category === "shoes")) s += 1;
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

  const f = items.filter((i) => i.category !== "accessory").map(formalityOf);
  const spread = Math.max(...f) - Math.min(...f);
  if (spread > 2) s -= 2.5 * (spread - 2);

  const rule = OCCASION_RULES[ctx.occasion];
  if (rule && items.filter((i) => prefersType(i, ctx.occasion)).length >= 2) {
    reasons.push({ weight: 3, text: rule.reason });
  }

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
  // I capi fuori luogo per il tempo o per l'occasione si scartano, se nella categoria c'è altro
  const byCat = (c: Category) => {
    const all = scored.filter((s) => s.item.category === c);
    const fit = all.filter((s) => !unsuitable(s.item, ctx) && !avoidedFor(s.item, ctx.occasion));
    if (fit.length > 0) return fit;
    const weatherFit = all.filter((s) => !unsuitable(s.item, ctx));
    return weatherFit.length > 0 ? weatherFit : all;
  };

  // Sopra: una base (t-shirt, canotta, camicia…) con eventualmente uno strato caldo sopra.
  // Se nell'armadio ci sono solo maglioni/felpe, fanno loro da base.
  const allTops = byCat("top");
  const baseTops = allTops.filter((s) => !isLayerTop(s.item));
  const layerTops = baseTops.length > 0 ? allTops.filter((s) => isLayerTop(s.item)) : [];
  const tops = top(baseTops.length > 0 ? baseTops : allTops, 10);
  const layers = top(layerTops, 5);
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

  const layerOptions: (Scored | null)[] = ctx.temp >= 22 || layers.length === 0 ? [null] : [null, ...layers];
  const withLayer = (parts: Scored[]) => layerOptions.map((l) => (l ? [l, ...parts] : parts));
  const bases: Scored[][] = [
    ...tops.flatMap((t) => bottoms.flatMap((b) => withLayer([t, b]))),
    ...dresses.flatMap((d) => withLayer([d])),
  ];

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
      items: [...list].sort(bySlot),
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
  const ids = (list: Scored[]) => top(list, 10).map((s) => s.item.id);
  const alternatives = Object.fromEntries(
    SLOT_ORDER.map((slot) => [
      slot,
      slot === "top"
        ? ids(baseTops.length > 0 ? baseTops : allTops)
        : slot === "layer"
          ? ids(layerTops)
          : ids(byCat(slot)),
    ]),
  ) as Record<Slot, string[]>;

  return {
    suggestions: picked.map(({ key, items, outfit, reasons, score }) => ({ key, items, outfit, reasons, score })),
    alternatives,
  };
}
