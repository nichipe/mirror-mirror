"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, Shirt, Undo2 } from "lucide-react";
import { clearWear, logWear } from "@/app/(app)/indosso/actions";

/** Annulla la registrazione di oggi. */
export function ClearWearButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => clearWear("today"))}
      className="glass inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium shadow-lg shadow-black/5 transition active:scale-95 disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />} Annulla
    </button>
  );
}

/** "Indosso oggi" dal dettaglio di un outfit: registra i suoi capi con un tocco. */
export function WearOutfitButton({ outfitId, wornToday }: { outfitId: string; wornToday: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (wornToday) {
    return (
      <p className="glass flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-medium shadow-lg shadow-black/5">
        <Check className="size-4" /> Lo indossi oggi
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await logWear({ day: "today", outfitId, itemIds: [] });
            if (result.error) setError(result.error);
            else router.refresh();
          })
        }
        className="glass flex h-12 items-center justify-center gap-2 rounded-2xl text-base font-medium shadow-lg shadow-black/5 transition active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Shirt className="size-4" />} Indosso oggi
      </button>
      {error && <p className="text-center text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
