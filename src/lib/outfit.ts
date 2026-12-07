import { z } from "zod";
import { isLayerTop, type Category, type ItemWithImages } from "@/lib/wardrobe";

/* ── Vocabolario degli outfit (condiviso tra client e server) ─────────────── */

export const OCCASIONS = ["Tutti i giorni", "Lavoro", "Tempo libero", "Sera", "Sport", "Cerimonia", "Viaggio"];

/** Strati del "manichino", dall'alto in basso; gli accessori sono a parte. */
export const LAYER_SLOTS: { id: Category; label: string }[] = [
  { id: "outerwear", label: "Capospalla" },
  { id: "top", label: "Sopra" },
  { id: "dress", label: "Abito" },
  { id: "bottom", label: "Sotto" },
  { id: "shoes", label: "Scarpe" },
  { id: "accessory", label: "Accessori" },
];

/** Proporzioni della tela su cui si compone l'outfit (larghezza / altezza). */
export const CANVAS_RATIO = 3 / 4;

/** Posizione di un capo nella tela: centro (x, y), larghezza del riquadro (w), livello (z). */
export type Placement = { item_id: string; x: number; y: number; w: number; z: number };

/** Capo dell'outfit con i dati utili a disegnarlo. */
export type OutfitPiece = Placement & {
  name: string;
  category: Category;
  thumbUrl: string | null;
  archived: boolean;
};

export type OutfitMode = "layers" | "free";

export type Outfit = {
  id: string;
  name: string;
  occasion: string | null;
  favorite: boolean;
  mode: OutfitMode;
  notes: string | null;
  created_at: string;
  pieces: OutfitPiece[];
};

/** Capo disponibile nell'editor (dall'armadio, non archiviato). */
export type PickerItem = Pick<ItemWithImages, "id" | "name" | "category" | "subcategory" | "thumbUrl">;

/* ── Composizione automatica ──────────────────────────────────────────────── */

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Dispone i capi scelti nella modalità a strati come in un flat lay: parte alta, parte
 * bassa e scarpe in colonna, il capospalla affiancato, gli accessori sul lato.
 */
export function autoLayout(
  items: { id: string; category: Category; subcategory?: string | null }[],
): Placement[] {
  const by = (c: Category) => items.filter((i) => i.category === c);
  const outer = by("outerwear")[0];
  // Con due capi "Sopra" la base (t-shirt, camicia…) sta dietro e lo strato caldo davanti
  const tops = by("top").sort(
    (a, b) =>
      Number(isLayerTop({ category: a.category, subcategory: a.subcategory ?? null })) -
      Number(isLayerTop({ category: b.category, subcategory: b.subcategory ?? null })),
  );
  const top = tops[0];
  const layer = tops[1];
  const dress = by("dress")[0];
  const bottom = by("bottom")[0];
  const shoes = by("shoes")[0];
  const accessories = by("accessory");

  const cx = outer ? 0.4 : accessories.length ? 0.44 : 0.5;
  const out: Placement[] = [];
  const put = (id: string, x: number, y: number, w: number, z: number) =>
    out.push({ item_id: id, x: round(x), y: round(y), w: round(w), z });

  if (dress && !top && !bottom) {
    put(dress.id, cx, 0.42, 0.66, 3);
  } else {
    if (top && layer) {
      const y = bottom || dress ? 0.24 : 0.36;
      put(top.id, cx - 0.1, y - 0.02, 0.44, 3);
      put(layer.id, cx + 0.08, y + 0.03, 0.48, 4);
    } else if (top) put(top.id, cx, bottom || dress ? 0.24 : 0.36, 0.52, 3);
    if (dress) put(dress.id, cx, top ? 0.5 : 0.36, 0.56, 2);
    if (bottom) put(bottom.id, cx, top || dress ? 0.58 : 0.42, 0.5, 2);
  }
  if (outer) put(outer.id, 0.66, 0.3, 0.52, 1);
  if (shoes) put(shoes.id, outer ? 0.72 : cx + 0.22, 0.86, 0.3, 4);
  accessories.slice(0, 4).forEach((a, i) => {
    put(a.id, outer ? 0.16 + (i % 2) * 0.68 : 0.82, outer ? 0.78 - Math.floor(i / 2) * 0.62 : 0.16 + i * 0.22, 0.24, 5);
  });
  return out;
}

/* ── Validazione ──────────────────────────────────────────────────────────── */

const uuid = z.uuid();

export const outfitInputSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Dai un nome all'outfit.").max(80, "Massimo 80 caratteri."),
  occasion: z
    .string()
    .trim()
    .max(40, "Massimo 40 caratteri.")
    .transform((v) => (v === "" ? null : v)),
  favorite: z.boolean(),
  mode: z.enum(["layers", "free"]),
  notes: z
    .string()
    .trim()
    .max(500, "Massimo 500 caratteri.")
    .transform((v) => (v === "" ? null : v)),
  pieces: z
    .array(
      z.object({
        item_id: uuid,
        x: z.number().min(-0.5).max(1.5),
        y: z.number().min(-0.5).max(1.5),
        w: z.number().min(0.05).max(1.5),
        z: z.number().int().min(0).max(100),
      }),
    )
    .min(1, "Scegli almeno un capo.")
    .max(20, "Massimo 20 capi."),
});
export type OutfitInput = z.input<typeof outfitInputSchema>;
