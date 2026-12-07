"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  STORAGE_BUCKET,
  formDataToItemInput,
  imagePathsSchema,
  itemInputSchema,
  type ImagePaths,
} from "@/lib/wardrobe";

export type ItemFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Legge i percorsi immagine inviati dal client e verifica che siano nella cartella del capo. */
function parseImages(raw: FormDataEntryValue | null, prefix: string): ImagePaths | null | "invalid" {
  if (!raw) return null;
  try {
    const paths = imagePathsSchema.parse(JSON.parse(String(raw)));
    const all = [paths.photo_path, paths.thumb_path, paths.cutout_path].filter(Boolean) as string[];
    return all.every((p) => p.startsWith(prefix) && !p.includes("..")) ? paths : "invalid";
  } catch {
    return "invalid";
  }
}

async function removeFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(list);
  if (error) console.error("Eliminazione file non riuscita", error.message);
}

/** Crea o aggiorna un capo. Le immagini sono già state caricate dal browser. */
export async function saveItem(_prev: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const profile = await getCurrentProfile();
  const id = String(formData.get("id") ?? "");
  const mode = formData.get("mode") === "edit" ? "edit" : "create";
  if (!UUID_RE.test(id)) return { error: "Richiesta non valida." };

  const images = parseImages(formData.get("images"), `${profile.id}/${id}/`);
  if (images === "invalid") return { error: "Immagini non valide. Riprova a caricare la foto." };

  const parsed = itemInputSchema.safeParse(formDataToItemInput(formData));
  if (!parsed.success) {
    // Le immagini appena caricate verranno ricaricate al prossimo invio: elimina queste
    if (images) await removeFiles([images.photo_path, images.cutout_path, images.thumb_path]);
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { error: "Controlla i campi evidenziati.", fieldErrors };
  }

  const supabase = await createClient();

  if (mode === "create") {
    if (!images) return { error: "Aggiungi una foto del capo." };
    const { error } = await supabase.from("items").insert({ id, ...parsed.data, ...images });
    if (error) {
      console.error("Creazione capo non riuscita", error.message);
      await removeFiles([images.photo_path, images.cutout_path, images.thumb_path]);
      return { error: "Salvataggio non riuscito. Riprova." };
    }
  } else {
    const { data: previous } = await supabase
      .from("items")
      .select("photo_path, cutout_path, thumb_path")
      .eq("id", id)
      .maybeSingle();
    if (!previous) return { error: "Capo non trovato." };

    const { error } = await supabase
      .from("items")
      .update({ ...parsed.data, ...(images ?? {}) })
      .eq("id", id);
    if (error) {
      console.error("Modifica capo non riuscita", error.message);
      if (images) await removeFiles([images.photo_path, images.cutout_path, images.thumb_path]);
      return { error: "Salvataggio non riuscito. Riprova." };
    }
    // Foto sostituita: elimina i file precedenti
    if (images) {
      await removeFiles([previous.photo_path, previous.cutout_path, previous.thumb_path]);
    }
  }

  revalidatePath("/armadio");
  redirect(`/armadio/${id}`);
}

export async function setArchived(id: string, archived: boolean) {
  await getCurrentProfile();
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  await supabase
    .from("items")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePath("/armadio");
  revalidatePath(`/armadio/${id}`);
}

export async function setFavorite(id: string, favorite: boolean) {
  await getCurrentProfile();
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  await supabase.from("items").update({ favorite }).eq("id", id);
  revalidatePath("/armadio");
  revalidatePath(`/armadio/${id}`);
}

export async function deleteItem(id: string) {
  const profile = await getCurrentProfile();
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) throw new Error("Eliminazione non riuscita.");

  // Elimina tutti i file della cartella del capo
  const folder = `${profile.id}/${id}`;
  const { data: files } = await supabase.storage.from(STORAGE_BUCKET).list(folder);
  await removeFiles((files ?? []).map((f) => `${folder}/${f.name}`));

  revalidatePath("/armadio");
  redirect("/armadio");
}
