"use client";

import { useTransition } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { resetRejectedToday } from "@/app/(app)/advice-actions";

/** Ripropone le combinazioni scartate oggi. */
export function ResetRejectedButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => resetRejectedToday())}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-background transition active:scale-95 disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Riproponi le scartate
    </button>
  );
}
