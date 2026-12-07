"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Check, Heart, Loader2, Minus, Shirt, Sparkles, X } from "lucide-react";
import { rejectSuggestion } from "@/app/(app)/advice-actions";
import { logWear } from "@/app/(app)/indosso/actions";
import { OutfitCanvas } from "@/components/outfit/outfit-canvas";
import type { AdvicePiece } from "@/lib/advice";
import { SLOT_ORDER, slotLabel, slotOf, type Slot } from "@/lib/advice-engine";
import { autoLayout } from "@/lib/outfit";

type Props = {
  index: number;
  items: AdvicePiece[];
  outfit: { id: string; name: string } | null;
  reasons: string[];
  alternatives: Record<Slot, AdvicePiece[]>;
};

/** Capi che si possono togliere da una proposta senza lasciarla incompleta. */
const OPTIONAL: Slot[] = ["outerwear", "layer", "accessory"];

const sortBySlot = (list: AdvicePiece[]) =>
  [...list].sort((a, b) => SLOT_ORDER.indexOf(slotOf(a)) - SLOT_ORDER.indexOf(slotOf(b)));

export function SuggestionCard({ index, items: initial, outfit, reasons, alternatives }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"wear" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changed = items.map((i) => i.id).join() !== initial.map((i) => i.id).join();
  const current = items.find((i) => i.id === swapping) ?? null;
  const options = useMemo(() => {
    if (!current) return [];
    const used = new Set(items.map((i) => i.id));
    return alternatives[slotOf(current)].filter((a) => !used.has(a.id));
  }, [alternatives, current, items]);
  // Lo strato caldo si può togliere solo se sotto c'è una base (altrimenti resterebbe senza "Sopra")
  const removable =
    current !== null &&
    OPTIONAL.includes(slotOf(current)) &&
    (slotOf(current) !== "layer" || items.some((i) => slotOf(i) === "top"));

  const pieces = useMemo(() => {
    const layout = new Map(autoLayout(items).map((p) => [p.item_id, p]));
    return items.flatMap((i) => {
      const p = layout.get(i.id);
      return p ? [{ ...p, name: i.name, category: i.category, thumbUrl: i.thumbUrl, archived: false }] : [];
    });
  }, [items]);

  const replace = (next: AdvicePiece | null) => {
    if (!current) return;
    setItems((list) =>
      sortBySlot(next ? list.map((i) => (i.id === current.id ? next : i)) : list.filter((i) => i.id !== current.id)),
    );
    setSwapping(null);
  };

  const run = (kind: "wear" | "reject") => {
    setError(null);
    setAction(kind);
    startTransition(async () => {
      const ids = items.map((i) => i.id);
      const result =
        kind === "wear"
          ? await logWear({ day: "today", outfitId: changed ? null : (outfit?.id ?? null), itemIds: ids })
          : await rejectSuggestion(ids);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  };

  return (
    <article className="glass flex w-[min(20rem,82vw)] shrink-0 snap-center flex-col overflow-hidden rounded-3xl shadow-lg shadow-black/5 lg:w-auto">
      <div className="relative bg-ink/[0.02] px-6 pt-3 dark:bg-white/[0.03]">
        <span className="absolute left-3.5 top-3 text-xs font-medium text-muted">Proposta {index + 1}</span>
        {outfit && !changed && (
          <span className="absolute right-3 top-2.5 inline-flex max-w-[60%] items-center gap-1 truncate rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
            <Heart className="size-3 shrink-0" /> <span className="truncate">{outfit.name}</span>
          </span>
        )}
        <OutfitCanvas pieces={pieces} className="mx-auto max-w-[13rem]" />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3.5">
        {reasons.length > 0 && !changed && (
          <ul className="flex flex-col gap-1 text-xs text-muted">
            {reasons.map((r) => (
              <li key={r} className="flex gap-1.5">
                <Sparkles className="mt-0.5 size-3 shrink-0 text-accent" /> {r}
              </li>
            ))}
          </ul>
        )}

        {/* Capi della proposta: un tocco per cambiarli */}
        <div>
          <p className="mb-1.5 text-[11px] text-muted">Tocca un capo per cambiarlo</p>
          <ul className="flex flex-wrap gap-1.5">
            {items.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  title={`${slotLabel(slotOf(i))}: ${i.name}`}
                  aria-pressed={swapping === i.id}
                  onClick={() => setSwapping((s) => (s === i.id ? null : i.id))}
                  className={`flex size-11 items-center justify-center rounded-xl p-1 transition ${
                    swapping === i.id ? "bg-accent/15 ring-2 ring-accent" : "bg-ink/[0.04] dark:bg-white/[0.06]"
                  }`}
                >
                  <Thumb item={i} />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {current && (
          <div className="rounded-2xl bg-ink/[0.03] p-2.5 dark:bg-white/[0.04]">
            <p className="mb-2 truncate text-xs">
              <span className="text-muted">{slotLabel(slotOf(current))}:</span> {current.name}
            </p>
            {options.length === 0 && !removable ? (
              <p className="text-xs text-muted">Nessun altro capo di questa categoria.</p>
            ) : (
              <ul className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {removable && (
                  <li className="shrink-0">
                    <button
                      type="button"
                      onClick={() => replace(null)}
                      className="flex size-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-line text-[10px] text-muted"
                    >
                      <Minus className="size-4" /> Togli
                    </button>
                  </li>
                )}
                {options.map((o) => (
                  <li key={o.id} className="shrink-0">
                    <button
                      type="button"
                      title={o.name}
                      onClick={() => replace(o)}
                      className="flex size-14 items-center justify-center rounded-xl bg-surface p-1 shadow-sm transition active:scale-95"
                    >
                      <Thumb item={o} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-auto flex gap-2 pt-1">
          <button
            type="button"
            disabled={pending}
            onClick={() => run("wear")}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink text-sm font-medium text-background transition active:scale-[0.98] disabled:opacity-60"
          >
            {pending && action === "wear" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Indosso questo
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("reject")}
            aria-label="Scarta questa proposta"
            title="Scarta"
            className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 text-sm font-medium transition active:scale-[0.98] disabled:opacity-60"
          >
            {pending && action === "reject" ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
            Scarta
          </button>
        </div>
        {error && <p className="text-center text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </article>
  );
}

function Thumb({ item }: { item: AdvicePiece }) {
  return item.thumbUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
    <img src={item.thumbUrl} alt={item.name} loading="lazy" decoding="async" className="size-full object-contain" />
  ) : (
    <Shirt className="size-5 text-muted" strokeWidth={1.25} />
  );
}
