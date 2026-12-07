/**
 * Elaborazione delle foto nel browser: ridimensionamento/compressione, rimozione dello
 * sfondo (IMG.LY, modello scaricato la prima volta e poi tenuto in cache dal browser)
 * e caricamento su Supabase Storage.
 */
import { createClient } from "@/lib/supabase/client";
import { STORAGE_BUCKET, type ImagePaths } from "@/lib/wardrobe";

const PHOTO_MAX = 1600; // lato lungo della foto originale
const CUTOUT_MAX = 1200; // lato lungo della foto scontornata
const THUMB_MAX = 480; // miniatura per gli elenchi

type Source = ImageBitmap | HTMLCanvasElement;

async function toBitmap(blob: Blob): Promise<ImageBitmap> {
  // imageOrientation applica la rotazione EXIF delle foto scattate col telefono
  return createImageBitmap(blob, { imageOrientation: "from-image" });
}

function canvasFor(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function fit(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Codifica immagine non riuscita"))), type, quality),
  );
}

/**
 * Codifica in WebP; se il browser non lo supporta (Safari restituisce PNG) usa JPEG per le
 * immagini senza trasparenza e PNG per quelle trasparenti.
 */
async function encodeBest(canvas: HTMLCanvasElement, transparent: boolean): Promise<Blob> {
  const webp = await encode(canvas, "image/webp", transparent ? 0.9 : 0.85);
  if (webp.type === "image/webp") return webp;
  return transparent ? encode(canvas, "image/png", 1) : encode(canvas, "image/jpeg", 0.86);
}

function draw(source: Source, max: number) {
  const { width, height } = fit(source.width, source.height, max);
  const canvas = canvasFor(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

/** Ritaglia i bordi completamente trasparenti, lasciando un piccolo margine. */
function trimTransparent(source: ImageBitmap): HTMLCanvasElement {
  const full = canvasFor(source.width, source.height);
  const ctx = full.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, full.width, full.height);
  let top = height, left = width, right = -1, bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  if (right < 0) return full; // niente di visibile: lascia com'è
  const pad = Math.round(Math.max(right - left, bottom - top) * 0.04);
  left = Math.max(0, left - pad);
  top = Math.max(0, top - pad);
  right = Math.min(width - 1, right + pad);
  bottom = Math.min(height - 1, bottom + pad);
  const out = canvasFor(right - left + 1, bottom - top + 1);
  out.getContext("2d")!.drawImage(full, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

export type ProcessedPhoto = {
  photo: Blob;
  cutout: Blob | null;
  thumb: Blob;
  /** URL locali per l'anteprima (da rilasciare con URL.revokeObjectURL). */
  photoUrl: string;
  cutoutUrl: string | null;
};

/** Comprime la foto scelta (ruotata correttamente) e genera la miniatura. */
export async function preparePhoto(file: Blob): Promise<{ photo: Blob; photoUrl: string }> {
  const bitmap = await toBitmap(file);
  const photo = await encodeBest(draw(bitmap, PHOTO_MAX), false);
  bitmap.close();
  return { photo, photoUrl: URL.createObjectURL(photo) };
}

export type RemovalProgress = { phase: "download" | "processing"; ratio: number };

/** Rimuove lo sfondo. Restituisce l'immagine scontornata, già ritagliata e compressa. */
export async function removePhotoBackground(
  photo: Blob,
  onProgress?: (p: RemovalProgress) => void,
): Promise<{ cutout: Blob; cutoutUrl: string }> {
  const { removeBackground } = await import("@imgly/background-removal");
  const png = await removeBackground(photo, {
    model: "isnet_quint8",
    output: { format: "image/png" },
    progress: (key, current, total) => {
      const phase = key.startsWith("fetch") ? "download" : "processing";
      onProgress?.({ phase, ratio: total ? current / total : 0 });
    },
  });
  const bitmap = await toBitmap(png);
  const trimmed = trimTransparent(bitmap);
  bitmap.close();
  const cutout = await encodeBest(draw(trimmed, CUTOUT_MAX), true);
  return { cutout, cutoutUrl: URL.createObjectURL(cutout) };
}

/** Miniatura dell'immagine principale (scontornata se presente). */
export async function makeThumb(main: Blob, transparent: boolean): Promise<Blob> {
  const bitmap = await toBitmap(main);
  const thumb = await encodeBest(draw(bitmap, THUMB_MAX), transparent);
  bitmap.close();
  return thumb;
}

const ext = (blob: Blob) =>
  blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";

/**
 * Carica le immagini in <userId>/<itemId>/ con un suffisso di versione (così una foto
 * sostituita non resta in cache) e restituisce i percorsi da salvare sul capo.
 */
export async function uploadItemImages(
  userId: string,
  itemId: string,
  images: { photo: Blob; cutout: Blob | null; thumb: Blob },
): Promise<ImagePaths> {
  const supabase = createClient();
  const version = Date.now().toString(36);
  const base = `${userId}/${itemId}`;

  const upload = async (name: string, blob: Blob) => {
    const path = `${base}/${name}-${version}.${ext(blob)}`;
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
    if (error) throw new Error(`Caricamento non riuscito: ${error.message}`);
    return path;
  };

  const [photo_path, cutout_path, thumb_path] = await Promise.all([
    upload("photo", images.photo),
    images.cutout ? upload("cutout", images.cutout) : Promise.resolve(null),
    upload("thumb", images.thumb),
  ]);
  return { photo_path, cutout_path, thumb_path };
}
