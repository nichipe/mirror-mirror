"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Archive, ArchiveRestore, Heart, Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteItem, setArchived, setFavorite } from "@/app/(app)/armadio/actions";

/** Pulsante preferito (cuore) con aggiornamento immediato. */
export function FavoriteButton({ id, favorite }: { id: string; favorite: boolean }) {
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
          await setFavorite(id, !value);
        })
      }
      className="glass flex size-10 items-center justify-center rounded-full shadow-lg shadow-black/5 transition active:scale-95"
    >
      <Heart className={`size-[18px] ${value ? "fill-accent text-accent" : "text-ink"}`} strokeWidth={1.9} />
    </button>
  );
}

export function ItemActions({ id, archived }: { id: string; archived: boolean }) {
  const [archiving, startArchive] = useTransition();
  const [deleting, startDelete] = useTransition();

  const action =
    "glass flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-medium shadow-lg shadow-black/5 transition active:scale-[0.98] disabled:opacity-60";

  return (
    <div className="grid grid-cols-2 gap-3">
      <Link
        href={`/armadio/${id}/modifica`}
        className="col-span-2 flex h-12 items-center justify-center gap-2 rounded-2xl bg-ink text-base font-medium text-background transition active:scale-[0.98]"
      >
        <Pencil className="size-4" /> Modifica
      </Link>
      <button
        type="button"
        disabled={archiving}
        onClick={() => startArchive(() => setArchived(id, !archived))}
        className={action}
      >
        {archiving ? (
          <Loader2 className="size-4 animate-spin" />
        ) : archived ? (
          <ArchiveRestore className="size-4" />
        ) : (
          <Archive className="size-4" />
        )}
        {archived ? "Ripristina" : "Archivia"}
      </button>
      <button
        type="button"
        disabled={deleting}
        onClick={() => {
          if (confirm("Eliminare definitivamente questo capo e le sue foto?")) {
            startDelete(() => deleteItem(id));
          }
        }}
        className={`${action} text-red-600 dark:text-red-400`}
      >
        {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
        Elimina
      </button>
    </div>
  );
}
