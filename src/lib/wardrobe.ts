import { z } from "zod";

/* ── Vocabolario dell'armadio (condiviso tra client e server) ─────────────── */

export const CATEGORIES = [
  { id: "top", label: "Sopra", plural: "Sopra" },
  { id: "bottom", label: "Sotto", plural: "Sotto" },
  { id: "dress", label: "Abito", plural: "Abiti" },
  { id: "outerwear", label: "Capospalla", plural: "Capispalla" },
  { id: "shoes", label: "Scarpe", plural: "Scarpe" },
  { id: "accessory", label: "Accessorio", plural: "Accessori" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [Category, ...Category[]];

export const SUBCATEGORIES: Record<Category, string[]> = {
  top: ["T-shirt", "Camicia", "Polo", "Maglione", "Cardigan", "Felpa", "Top", "Canotta", "Dolcevita"],
  bottom: ["Jeans", "Pantaloni", "Chino", "Gonna", "Shorts", "Leggings", "Pantaloni tuta"],
  dress: ["Vestito", "Tuta intera", "Completo", "Abito da cerimonia"],
  outerwear: ["Giacca", "Blazer", "Cappotto", "Piumino", "Trench", "Impermeabile", "Giubbotto", "Gilet"],
  shoes: ["Sneakers", "Stivali", "Stivaletti", "Mocassini", "Stringate", "Décolleté", "Sandali", "Ballerine"],
  accessory: ["Borsa", "Zaino", "Cintura", "Sciarpa", "Cappello", "Guanti", "Occhiali", "Orologio", "Gioielli", "Cravatta"],
};

export const COLORS = [
  { id: "black", label: "Nero", hex: "#1c1917" },
  { id: "white", label: "Bianco", hex: "#fafaf9" },
  { id: "grey", label: "Grigio", hex: "#9ca3af" },
  { id: "beige", label: "Beige", hex: "#d6c7a8" },
  { id: "brown", label: "Marrone", hex: "#7c4a2d" },
  { id: "navy", label: "Blu navy", hex: "#1e2a4a" },
  { id: "blue", label: "Blu", hex: "#2563eb" },
  { id: "lightblue", label: "Azzurro", hex: "#93c5fd" },
  { id: "green", label: "Verde", hex: "#16a34a" },
  { id: "olive", label: "Verde oliva", hex: "#6b7039" },
  { id: "red", label: "Rosso", hex: "#dc2626" },
  { id: "burgundy", label: "Bordeaux", hex: "#7f1d1d" },
  { id: "pink", label: "Rosa", hex: "#f9a8d4" },
  { id: "purple", label: "Viola", hex: "#7c3aed" },
  { id: "yellow", label: "Giallo", hex: "#facc15" },
  { id: "orange", label: "Arancione", hex: "#f97316" },
  { id: "gold", label: "Oro", hex: "#c9a227" },
  { id: "silver", label: "Argento", hex: "#c0c4cc" },
] as const;
export type ColorId = (typeof COLORS)[number]["id"];
const COLOR_IDS = COLORS.map((c) => c.id) as [ColorId, ...ColorId[]];

export const PATTERNS = ["Tinta unita", "Righe", "Quadri", "Pois", "Floreale", "Fantasia", "Animalier", "Mimetico"];

export const SEASONS = [
  { id: "spring", label: "Primavera" },
  { id: "summer", label: "Estate" },
  { id: "autumn", label: "Autunno" },
  { id: "winter", label: "Inverno" },
] as const;
export type Season = (typeof SEASONS)[number]["id"];
const SEASON_IDS = SEASONS.map((s) => s.id) as [Season, ...Season[]];

export const WARMTH_LABELS = ["Leggerissimo", "Leggero", "Medio", "Caldo", "Molto caldo"];
export const FORMALITY_LABELS = ["Sportivo", "Casual", "Smart casual", "Elegante", "Formale"];

/**
 * Capi "Sopra" che si indossano sopra un'altra maglia (strato caldo): nelle proposte del
 * giorno vanno abbinati a una base (t-shirt, canotta, camicia…) invece di sostituirla.
 */
export const LAYER_TOP_TYPES = ["Maglione", "Cardigan", "Felpa"];
export const isLayerTop = (i: { category: string; subcategory: string | null }) =>
  i.category === "top" && LAYER_TOP_TYPES.some((t) => t.toLowerCase() === (i.subcategory ?? "").trim().toLowerCase());

export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const colorById = (id: string) => COLORS.find((c) => c.id === id);
export const seasonLabel = (id: string) => SEASONS.find((s) => s.id === id)?.label ?? id;

/* ── Tipi e validazione ───────────────────────────────────────────────────── */

export type Item = {
  id: string;
  name: string;
  category: Category;
  subcategory: string | null;
  colors: ColorId[];
  pattern: string | null;
  materials: string[];
  brand: string | null;
  size: string | null;
  seasons: Season[];
  warmth: number;
  formality: number;
  waterproof: boolean;
  price: number | null;
  purchased_on: string | null;
  notes: string | null;
  photo_path: string | null;
  cutout_path: string | null;
  thumb_path: string | null;
  favorite: boolean;
  archived_at: string | null;
  created_at: string;
};

/** Capo con gli URL firmati (temporanei) delle immagini. */
export type ItemWithImages = Item & { imageUrl: string | null; thumbUrl: string | null };

/** Valori già usati dall'utente, proposti nel modulo del capo. */
export type ItemSuggestions = { brands: string[]; materials: string[] };

/** Materiali comuni, proposti anche prima di averli usati. */
export const COMMON_MATERIALS = [
  "Cotone", "Lino", "Lana", "Cashmere", "Seta", "Denim", "Pelle", "Camoscio",
  "Poliestere", "Viscosa", "Nylon", "Misto",
];

/** Rimuove i duplicati ignorando maiuscole/minuscole (tiene la prima forma scritta). */
function uniqueCaseInsensitive(values: string[]) {
  const seen = new Set<string>();
  return values.filter((v) => {
    const key = v.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Massimo ${max} caratteri.`)
    .transform((v) => (v === "" ? null : v));

/** Campi del modulo, come arrivano dal client (FormData già convertito in oggetto). */
export const itemInputSchema = z.object({
  name: z.string().trim().min(1, "Dai un nome al capo.").max(80, "Massimo 80 caratteri."),
  category: z.enum(CATEGORY_IDS, { message: "Scegli una categoria." }),
  subcategory: optionalText(40),
  colors: z.array(z.enum(COLOR_IDS)).max(5, "Massimo 5 colori."),
  pattern: optionalText(30),
  materials: z
    .array(z.string().trim().min(1).max(60, "Massimo 60 caratteri per materiale."))
    .max(5, "Massimo 5 materiali.")
    .transform(uniqueCaseInsensitive),
  brand: optionalText(60),
  size: optionalText(20),
  seasons: z.array(z.enum(SEASON_IDS)),
  warmth: z.coerce.number().int().min(1).max(5),
  formality: z.coerce.number().int().min(1).max(5),
  waterproof: z.boolean(),
  purchased_on: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data non valida."),
  notes: optionalText(1000),
  favorite: z.boolean(),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

/** Percorsi delle immagini caricate nello storage per il capo. */
export const imagePathsSchema = z.object({
  photo_path: z.string().min(1),
  cutout_path: z.string().min(1).nullable(),
  thumb_path: z.string().min(1),
});
export type ImagePaths = z.infer<typeof imagePathsSchema>;

export const STORAGE_BUCKET = "wardrobe";

/** Legge i campi del modulo capo da un FormData. */
export function formDataToItemInput(fd: FormData) {
  const s = (k: string) => String(fd.get(k) ?? "");
  return {
    name: s("name"),
    category: s("category"),
    subcategory: s("subcategory"),
    colors: fd.getAll("colors").map(String),
    pattern: s("pattern"),
    materials: fd.getAll("materials").map(String).filter((v) => v.trim() !== ""),
    brand: s("brand"),
    size: s("size"),
    seasons: fd.getAll("seasons").map(String),
    warmth: s("warmth") || "3",
    formality: s("formality") || "2",
    waterproof: fd.get("waterproof") === "on",
    purchased_on: s("purchased_on"),
    notes: s("notes"),
    favorite: fd.get("favorite") === "on",
  };
}
