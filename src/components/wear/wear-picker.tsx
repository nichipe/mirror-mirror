"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Layers, Loader2, Plus, Shirt } from "lucide-react";
import { logWear } from "@/app/(app)/indosso/actions";
import { OutfitCanvas } from "@/components/outfit/outfit-canvas";
import { Alert, Button } from "@/components/ui";
import type { Outfit, PickerItem } from "@/lib/outfit";
import { CATEGORIES, type Category } from "@/lib/wardrobe";

export type Day = "today" | "yesterday";
export type DaySelection = { outfitId: string | null; itemIds: string[] } | null;
type Tab = "outfit" | "items";

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function WearPicker({
  outfits,
  items,
  entries,
  initialDay = "today",
  initialTab,
  initialOutfitId,
}: {
  outfits: Outfit[];
  items: PickerItem[];
  /** Registrazioni già presenti, per oggi e ieri. */
  entries: Record<Day, DaySelection>;
  initialDay?: Day;
  initialTab?: Tab;
  initialOutfitId?: string;
}) {
  const router = useRouter();
  const preset = initialOutfitId ? outfits.find((o) => o.id === initialOutfitId) : undefined;
  const start = (d: Day) =>
    preset && d === initialDay
      ? { outfitId: preset.id, itemIds: preset.pieces.map((p) => p.item_id) }
      : (entries[d] ?? { outfitId: null, itemIds: [] });

  const [day, setDay] = useState<Day>(initialDay);
  const [tab, setTab] = useState<Tab>(initialTab ?? (outfits.length > 0 ? "outfit" : "items"));
  const [outfitId, setOutfitId] = useState<string | null>(start(initialDay).outfitId);
  const [itemIds, setItemIds] = useState<string[]>(start(initialDay).itemIds);
  const [category, setCategory] = useState<Category | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const outfit = outfits.find((o) => o.id === outfitId);
  // L'outfit resta collegato solo finché i capi scelti sono esattamente i suoi
  const linkedOutfit =
    outfit &&
    sameSet(
      itemIds,
      outfit.pieces.map((p) => p.item_id),
    )
      ? outfit
      : undefined;

  function changeDay(d: Day) {
    setDay(d);
    const s = start(d);
    setOutfitId(s.outfitId);
    setItemIds(s.itemIds);
    setError(null);
  }

  function pickOutfit(o: Outfit) {
    if (outfitId === o.id) {
      setOutfitId(null);
      setItemIds([]);
    } else {
      setOutfitId(o.id);
      setItemIds(o.pieces.map((p) => p.item_id));
    }
  }

  function toggleItem(id: string) {
    setItemIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await logWear({ day, outfitId: linkedOutfit?.id ?? null, itemIds });
      if (result.error) setError(result.error);
      else router.push("/");
    });
  }

  const shownItems = category === "all" ? items : items.filter((i) => i.category === category);
  const usedCategories = CATEGORIES.filter((c) => items.some((i) => i.category === c.id));
  const tabClass = (active: boolean) =>
    `flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition ${
      active ? "bg-ink text-background" : "text-muted"
    }`;

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Giorno */}
      <div className="flex gap-2">
        {(
          [
            ["today", "Oggi"],
            ["yesterday", "Ieri"],
          ] as const
        ).map(([d, label]) => (
          <button
            key={d}
            type="button"
            aria-pressed={day === d}
            onClick={() => changeDay(d)}
            className={`h-9 rounded-full border px-4 text-sm transition ${
              day === d ? "border-ink bg-ink text-background" : "glass border-transparent text-ink"
            }`}
          >
            {label}
            {entries[d] && <span className="ml-1.5 text-xs opacity-70">· registrato</span>}
          </button>
        ))}
      </div>

      {/* Da un outfit / capo per capo */}
      <div role="tablist" className="glass grid grid-cols-2 gap-1 rounded-full p-1 shadow-lg shadow-black/5">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "outfit"}
          onClick={() => setTab("outfit")}
          className={tabClass(tab === "outfit")}
        >
          <Layers className="size-4" /> Da un outfit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "items"}
          onClick={() => setTab("items")}
          className={tabClass(tab === "items")}
        >
          <Shirt className="size-4" /> Capo per capo
        </button>
      </div>

      {tab === "outfit" ? (
        outfits.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {outfits.map((o) => {
              const on = outfitId === o.id;
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickOutfit(o)}
                    className={`glass relative flex w-full flex-col overflow-hidden rounded-3xl text-left shadow-lg shadow-black/5 transition active:scale-[0.98] ${
                      on ? "ring-2 ring-ink" : ""
                    }`}
                  >
                    <div className="bg-ink/[0.02] p-2 dark:bg-white/[0.03]">
                      <OutfitCanvas pieces={o.pieces} lazy />
                    </div>
                    <span className="truncate px-3.5 pb-3 pt-1 text-sm font-medium">{o.name}</span>
                    {on && <Selected />}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="glass flex flex-col items-center gap-2 rounded-3xl px-6 py-10 text-center text-sm text-muted shadow-lg shadow-black/5">
            <p>Non hai ancora outfit salvati.</p>
            <Link
              href="/outfit/nuovo"
              className="inline-flex items-center gap-1.5 font-medium text-ink underline underline-offset-2"
            >
              <Plus className="size-4" /> Crea un outfit
            </Link>
          </div>
        )
      ) : (
        <>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:-mx-8 md:px-8">
            {[{ id: "all" as const, plural: "Tutti" }, ...usedCategories].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`h-9 shrink-0 rounded-full border px-4 text-sm transition ${
                  category === c.id ? "border-ink bg-ink text-background" : "glass border-transparent text-ink"
                }`}
              >
                {c.plural}
              </button>
            ))}
          </div>
          <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-3 lg:grid-cols-6 xl:grid-cols-8">
            {shownItems.map((it) => {
              const on = itemIds.includes(it.id);
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleItem(it.id)}
                    className={`glass relative flex w-full flex-col overflow-hidden rounded-2xl text-left shadow-md shadow-black/5 transition active:scale-[0.97] ${
                      on ? "ring-2 ring-ink" : ""
                    }`}
                  >
                    <span className="block aspect-square p-2">
                      {it.thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
                        <img src={it.thumbUrl} alt="" loading="lazy" className="size-full object-contain" />
                      ) : (
                        <span className="flex size-full items-center justify-center text-muted">
                          <Shirt className="size-8" strokeWidth={1.25} />
                        </span>
                      )}
                    </span>
                    <span className="truncate px-2 pb-2 text-xs">{it.name}</span>
                    {on && <Selected />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      {/* Barra di salvataggio, sopra la navigazione */}
      <div className="fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] z-20 mx-auto max-w-sm">
        <Button
          type="button"
          onClick={save}
          disabled={pending || itemIds.length === 0}
          className="w-full shadow-xl shadow-black/20"
        >
          {pending && <Loader2 className="size-5 animate-spin" />}
          <span className="min-w-0 truncate">
            {itemIds.length === 0
              ? "Scegli cosa indossi"
              : `Indosso ${linkedOutfit ? `“${linkedOutfit.name}”` : itemIds.length === 1 ? "1 capo" : `${itemIds.length} capi`}${day === "yesterday" ? " (ieri)" : ""}`}
          </span>
        </Button>
      </div>
    </div>
  );
}

function Selected() {
  return (
    <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-ink text-background">
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}
