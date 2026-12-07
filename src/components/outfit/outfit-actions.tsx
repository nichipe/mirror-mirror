"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Heart, Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteOutfit, setOutfitFavorite } from "@/app/(app)/outfit/actions";

export function OutfitFavoriteButton({ id, favorite }: { id: string; favorite: boolean }) {
  const [, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(favorite);
  return (
    <button
      type="button"
      aria-pressed={value}
      aria-label={value ? "Togli dai preferiti" : "Aggiungi ai preferiti"}
      onClick={() =>
        startTransition(async () => {
          setValue(!value);
          await setOutfitFavorite(id, !value);
        })
      }
      className="glass flex size-10 items-center justify-center rounded-full shadow-lg shadow-black/5 transition active:scale-95"
    >
      <Heart className={`size-[18px] ${value ? "fill-accent text-accent" : "text-ink"}`} strokeWidth={1.9} />
    </button>
  );
}

export function OutfitActions({ id }: { id: string }) {
  const [deleting, startDelete] = useTransition();
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link
        href={`/outfit/${id}/modifica`}
        className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-ink text-base font-medium text-background transition active:scale-[0.98]"
      >
        <Pencil className="size-4" /> Modifica
      </Link>
      <button
        type="button"
        disabled={deleting}
        onClick={() => {
          if (confirm("Eliminare questo outfit? I capi restano nell'armadio.")) startDelete(() => deleteOutfit(id));
        }}
        className="glass flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-medium text-red-600 shadow-lg shadow-black/5 transition active:scale-[0.98] disabled:opacity-60 dark:text-red-400"
      >
        {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
        Elimina
      </button>
    </div>
  );
}
