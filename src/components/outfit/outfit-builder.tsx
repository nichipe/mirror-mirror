"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from "react";
import { BringToFront, Layers, Loader2, Minus, Move, Plus, SendToBack, Shirt, Shuffle, Trash2, X } from "lucide-react";
import { saveOutfit, type OutfitFormState } from "@/app/(app)/outfit/actions";
import { OutfitCanvas, pieceBox } from "@/components/outfit/outfit-canvas";
import { FieldGroup, Textarea, Toggle } from "@/components/form-controls";
import { Alert, Button, Field, Input } from "@/components/ui";
import {
  LAYER_SLOTS,
  OCCASIONS,
  autoLayout,
  type Outfit,
  type OutfitMode,
  type OutfitPiece,
  type PickerItem,
  type Placement,
} from "@/lib/outfit";
import { CATEGORIES, type Category } from "@/lib/wardrobe";

type Selection = Partial<Record<Exclude<Category, "accessory">, string>> & { accessory: string[] };

const MAX_ACCESSORIES = 4;

function selectionFromPieces(pieces: { item_id: string; category: Category }[]): Selection {
  const sel: Selection = { accessory: [] };
  for (const p of pieces) {
    if (p.category === "accessory") {
      if (sel.accessory.length < MAX_ACCESSORIES) sel.accessory.push(p.item_id);
    } else sel[p.category] ??= p.item_id;
  }
  return sel;
}

function selectedIds(sel: Selection): string[] {
  const { accessory, ...rest } = sel;
  return [...Object.values(rest).filter((v): v is string => Boolean(v)), ...accessory];
}

export function OutfitBuilder({
  items,
  outfit,
  initialItemId,
}: {
  items: PickerItem[];
  outfit?: Outfit;
  initialItemId?: string;
}) {
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const [mode, setMode] = useState<OutfitMode>(outfit?.mode ?? "layers");
  const [selection, setSelection] = useState<Selection>(() => {
    if (outfit) return selectionFromPieces(outfit.pieces);
    const first = initialItemId ? byId.get(initialItemId) : undefined;
    return first ? selectionFromPieces([{ item_id: first.id, category: first.category }]) : { accessory: [] };
  });
  const [placements, setPlacements] = useState<Placement[]>(() =>
    outfit?.mode === "free" ? outfit.pieces.map(({ item_id, x, y, w, z }) => ({ item_id, x, y, w, z })) : [],
  );
  const [occasion, setOccasion] = useState(outfit?.occasion ?? "");
  const [state, setState] = useState<OutfitFormState>({});
  const [pending, startTransition] = useTransition();

  /** Capi con i dati per disegnarli (solo quelli ancora nell'armadio attivo). */
  const toPieces = (list: Placement[]): OutfitPiece[] =>
    list.flatMap((p) => {
      const item = byId.get(p.item_id);
      return item ? [{ ...p, name: item.name, category: item.category, thumbUrl: item.thumbUrl, archived: false }] : [];
    });

  const layered = autoLayout(
    selectedIds(selection).flatMap((id) => {
      const item = byId.get(id);
      return item ? [{ id, category: item.category }] : [];
    }),
  );
  const pieces = toPieces(mode === "layers" ? layered : placements);

  function switchMode(next: OutfitMode) {
    if (next === mode) return;
    if (next === "free") {
      // Parte dalla composizione a strati, se la tela libera è vuota
      if (placements.length === 0) setPlacements(layered);
    } else {
      setSelection(selectionFromPieces(toPieces(placements)));
    }
    setMode(next);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      id: outfit?.id,
      name: String(fd.get("name") ?? ""),
      occasion,
      favorite: fd.get("favorite") === "on",
      mode,
      notes: String(fd.get("notes") ?? ""),
      pieces: pieces.map(({ item_id, x, y, w, z }) => ({ item_id, x, y, w, z })),
    };
    startTransition(async () => {
      const result = await saveOutfit(payload);
      if (result) setState(result);
    });
  }

  const fe = state.fieldErrors ?? {};

  if (items.length === 0) {
    return (
      <div className="glass flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center shadow-lg shadow-black/5">
        <Shirt className="size-10 text-muted" strokeWidth={1.25} />
        <h2 className="font-medium">Il tuo armadio è vuoto</h2>
        <p className="text-sm text-muted">Aggiungi qualche capo per comporre il primo outfit.</p>
        <Link
          href="/armadio/nuovo"
          className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-background"
        >
          <Plus className="size-4" /> Aggiungi un capo
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-10"
    >
      <div className="flex min-w-0 flex-col gap-4">
        {/* ── Modalità ─────────────────────────────────────── */}
        <div
          role="tablist"
          aria-label="Modalità"
          className="glass grid grid-cols-2 gap-1 rounded-full p-1 shadow-lg shadow-black/5"
        >
          {(
            [
              ["layers", "A strati", Layers],
              ["free", "Libero", Move],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => switchMode(id)}
              className={`flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition ${
                mode === id ? "bg-ink text-background" : "text-muted"
              }`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>

        {mode === "layers" ? (
          <LayersEditor items={items} selection={selection} onChange={setSelection} />
        ) : (
          <FreeEditor items={items} placements={placements} onChange={setPlacements} pieces={pieces} />
        )}
      </div>

      {/* ── Anteprima e dati ──────────────────────────────── */}
      <div className="flex flex-col gap-5 lg:sticky lg:top-24">
        {mode === "layers" && (
          <section className="glass rounded-3xl p-3 shadow-lg shadow-black/5">
            <p className="px-1 pb-1 text-xs font-medium text-muted">Anteprima</p>
            {pieces.length > 0 ? (
              <OutfitCanvas pieces={pieces} className="mx-auto max-w-xs" />
            ) : (
              <p className="py-10 text-center text-sm text-muted">Scorri i capi per comporre l&apos;outfit.</p>
            )}
          </section>
        )}

        <Field label="Nome" error={fe.name}>
          <Input name="name" defaultValue={outfit?.name} placeholder="Es. Ufficio del lunedì" maxLength={80} />
        </Field>

        <FieldGroup label="Occasione" error={fe.occasion}>
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={occasion === o}
                onClick={() => setOccasion(occasion === o ? "" : o)}
                className={`h-9 rounded-full border px-3.5 text-sm transition ${
                  occasion === o ? "border-ink bg-ink text-background" : "border-line bg-surface text-ink"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </FieldGroup>

        <Toggle label="Preferito" name="favorite" defaultChecked={outfit?.favorite} />

        <Field label="Note" error={fe.notes}>
          <Textarea
            name="notes"
            defaultValue={outfit?.notes ?? ""}
            maxLength={500}
            placeholder="Quando indossarlo, con cosa…"
          />
        </Field>

        {state.error && <Alert tone="error">{state.error}</Alert>}

        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-5 animate-spin" />}
          {pending ? "Salvataggio…" : outfit ? "Salva modifiche" : "Salva outfit"}
        </Button>
      </div>
    </form>
  );
}

/* ── Modalità a strati: un carosello per strato ───────────────────────────── */

function LayersEditor({
  items,
  selection,
  onChange,
}: {
  items: PickerItem[];
  selection: Selection;
  onChange: Dispatch<SetStateAction<Selection>>;
}) {
  const slots = LAYER_SLOTS.filter((s) => s.id !== "accessory")
    .map((s) => ({ ...s, items: items.filter((i) => i.category === s.id) }))
    .filter((s) => s.items.length > 0);
  const accessories = items.filter((i) => i.category === "accessory");

  function shuffle() {
    const next: Selection = { accessory: [] };
    for (const s of slots) {
      // Abito o sopra/sotto: se ci sono entrambi, a volte l'uno a volte gli altri
      next[s.id as Exclude<Category, "accessory">] = s.items[Math.floor(Math.random() * s.items.length)].id;
    }
    if (next.dress && (next.top || next.bottom)) {
      if (Math.random() < 0.5) delete next.dress;
      else {
        delete next.top;
        delete next.bottom;
      }
    }
    if (next.outerwear && Math.random() < 0.4) delete next.outerwear;
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-xs text-muted">Scorri ogni strato per scegliere il capo.</p>
        <button
          type="button"
          onClick={shuffle}
          className="glass inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium shadow-lg shadow-black/5 active:scale-95"
        >
          <Shuffle className="size-3.5" /> Mescola
        </button>
      </div>
      <div className="glass divide-y divide-line/50 overflow-hidden rounded-3xl shadow-lg shadow-black/5">
        {slots.map((s) => (
          <LayerCarousel
            key={s.id}
            label={s.label}
            items={s.items}
            value={selection[s.id as Exclude<Category, "accessory">] ?? null}
            onChange={(id) =>
              // Aggiornamento funzionale: due caroselli possono fermarsi quasi insieme
              onChange((prev) => {
                const next = { ...prev };
                if (id) next[s.id as Exclude<Category, "accessory">] = id;
                else delete next[s.id as Exclude<Category, "accessory">];
                return next;
              })
            }
            small={s.id === "shoes"}
          />
        ))}
      </div>

      {accessories.length > 0 && (
        <section className="glass rounded-3xl p-3 shadow-lg shadow-black/5">
          <p className="px-1 pb-2 text-xs font-medium text-muted">
            Accessori <span className="font-normal">· fino a {MAX_ACCESSORIES}</span>
          </p>
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
            {accessories.map((a) => {
              const on = selection.accessory.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={on}
                  title={a.name}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      accessory: prev.accessory.includes(a.id)
                        ? prev.accessory.filter((x) => x !== a.id)
                        : [...prev.accessory, a.id].slice(-MAX_ACCESSORIES),
                    }))
                  }
                  className={`size-20 shrink-0 rounded-2xl border p-1.5 transition ${
                    on
                      ? "border-ink bg-surface shadow-md"
                      : "border-transparent bg-ink/[0.03] opacity-60 dark:bg-white/[0.04]"
                  }`}
                >
                  <Thumb item={a} />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function LayerCarousel({
  label,
  items,
  value,
  onChange,
  small,
}: {
  label: string;
  items: PickerItem[];
  value: string | null;
  onChange: (id: string | null) => void;
  small?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = value ? items.findIndex((i) => i.id === value) + 1 : 0; // 0 = nessuno
  const settled = useRef(index);

  const scrollToIndex = (i: number, behavior: ScrollBehavior) => centerCell(ref.current, i, behavior);

  // Allinea il carosello alla scelta quando cambia da fuori (apertura, "Mescola")
  useEffect(() => {
    if (settled.current !== index || ref.current?.scrollLeft === 0) {
      settled.current = index;
      centerCell(ref.current, index, "instant");
    }
  }, [index]);

  // La scelta è il capo al centro quando lo scorrimento si ferma
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const center = el.scrollLeft + el.clientWidth / 2;
        let best = 0;
        let bestDist = Infinity;
        Array.from(el.children).forEach((c, i) => {
          const cell = c as HTMLElement;
          const d = Math.abs(cell.offsetLeft + cell.offsetWidth / 2 - center);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        });
        if (best !== settled.current) {
          settled.current = best;
          onChange(best === 0 ? null : items[best - 1].id);
        }
      }, 90);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, [items, onChange]);

  const cell = small ? "h-20 w-28" : "h-28 w-28";
  const current = index > 0 ? items[index - 1] : null;

  return (
    <section className="relative">
      <p className="pointer-events-none absolute inset-x-4 top-2 z-10 flex items-baseline justify-between gap-2 text-[11px] font-medium text-muted">
        {label}
        <span className="max-w-[40%] truncate text-right font-normal">{current ? current.name : "Nessuno"}</span>
      </p>
      <div
        ref={ref}
        className={`relative flex snap-x snap-mandatory items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] px-[calc(50%-3.5rem)]`}
      >
        <button
          type="button"
          aria-label={`Nessun capo (${label})`}
          onClick={() => scrollToIndex(0, "smooth")}
          className={`${cell} flex shrink-0 snap-center items-center justify-center rounded-2xl border border-dashed text-muted transition ${
            index === 0 ? "border-ink/40" : "scale-90 border-line opacity-50"
          }`}
        >
          <X className="size-5" />
        </button>
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            aria-label={it.name}
            aria-pressed={index === i + 1}
            onClick={() => scrollToIndex(i + 1, "smooth")}
            className={`${cell} shrink-0 snap-center p-1 transition duration-200 ${
              index === i + 1 ? "" : "scale-[0.82] opacity-45"
            }`}
          >
            <Thumb item={it} />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Scorre il carosello in modo che la cella i sia al centro. */
function centerCell(el: HTMLElement | null, i: number, behavior: ScrollBehavior) {
  const cell = el?.children[i] as HTMLElement | undefined;
  if (!el || !cell) return;
  el.scrollTo({ left: cell.offsetLeft - (el.clientWidth - cell.offsetWidth) / 2, behavior });
}

function Thumb({ item }: { item: PickerItem }) {
  return item.thumbUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL firmato temporaneo dello storage
    <img
      src={item.thumbUrl}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      className="size-full object-contain drop-shadow-[0_8px_12px_rgb(0_0_0/0.14)]"
    />
  ) : (
    <span className="flex size-full items-center justify-center text-muted">
      <Shirt className="size-8" strokeWidth={1.25} />
    </span>
  );
}

/* ── Modalità libera: tela con trascinamento ───────────────────────────────── */

function FreeEditor({
  items,
  placements,
  pieces,
  onChange,
}: {
  items: PickerItem[];
  placements: Placement[];
  pieces: OutfitPiece[];
  onChange: (p: Placement[]) => void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; px: number; py: number; x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | "all">("all");

  const current = placements.find((p) => p.item_id === selected) ?? null;
  const maxZ = placements.reduce((m, p) => Math.max(m, p.z), 0);
  const minZ = placements.reduce((m, p) => Math.min(m, p.z), 0);

  const update = (id: string, patch: Partial<Placement>) =>
    onChange(placements.map((p) => (p.item_id === id ? { ...p, ...patch } : p)));

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>, p: Placement) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(p.item_id);
    drag.current = { id: p.item_id, px: e.clientX, py: e.clientY, x: p.x, y: p.y };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const rect = canvas.current?.getBoundingClientRect();
    if (!d || !rect) return;
    const clamp = (v: number) => Math.min(1.05, Math.max(-0.05, v));
    update(d.id, {
      x: Math.round(clamp(d.x + (e.clientX - d.px) / rect.width) * 1000) / 1000,
      y: Math.round(clamp(d.y + (e.clientY - d.py) / rect.height) * 1000) / 1000,
    });
  }

  function addItem(item: PickerItem) {
    if (placements.some((p) => p.item_id === item.id)) {
      setSelected(item.id);
      return;
    }
    if (placements.length >= 20) return;
    const w = item.category === "accessory" ? 0.26 : item.category === "shoes" ? 0.32 : 0.48;
    onChange([...placements, { item_id: item.id, x: 0.5, y: 0.5, w, z: maxZ + 1 }]);
    setSelected(item.id);
  }

  const shown = category === "all" ? items : items.filter((i) => i.category === category);
  const usedCategories = CATEGORIES.filter((c) => items.some((i) => i.category === c.id));

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={canvas}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setSelected(null);
        }}
        className="glass relative mx-auto w-full max-w-md overflow-hidden rounded-3xl shadow-lg shadow-black/5"
      >
        <div className="relative aspect-[3/4] w-full">
          {pieces.length === 0 && (
            <p className="absolute inset-0 flex items-center justify-center px-10 text-center text-sm text-muted">
              Tocca i capi qui sotto per aggiungerli, poi trascinali dove vuoi.
            </p>
          )}
          {pieces.map((p) => (
            <div
              key={p.item_id}
              role="button"
              tabIndex={0}
              aria-label={p.name}
              onPointerDown={(e) => onPointerDown(e, p)}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={(e) => {
                const step = 0.02;
                const moves: Record<string, Partial<Placement>> = {
                  ArrowLeft: { x: p.x - step },
                  ArrowRight: { x: p.x + step },
                  ArrowUp: { y: p.y - step },
                  ArrowDown: { y: p.y + step },
                };
                if (moves[e.key]) {
                  e.preventDefault();
                  update(p.item_id, moves[e.key]);
                }
              }}
              onFocus={() => setSelected(p.item_id)}
              className={`absolute touch-none cursor-grab select-none rounded-xl outline-none active:cursor-grabbing ${
                selected === p.item_id ? "ring-2 ring-accent/70 ring-offset-0" : ""
              }`}
              style={pieceBox(p)}
            >
              <Thumb
                item={{ id: p.item_id, name: p.name, category: p.category, subcategory: null, thumbUrl: p.thumbUrl }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Strumenti del capo selezionato */}
      <div className="glass mx-auto flex w-full max-w-md items-center gap-2 rounded-2xl p-2 shadow-lg shadow-black/5">
        {current ? (
          <>
            <ToolButton
              label="Rimpicciolisci"
              onClick={() => update(current.item_id, { w: Math.max(0.1, current.w - 0.05) })}
            >
              <Minus className="size-4" />
            </ToolButton>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={current.w}
              aria-label="Dimensione"
              onChange={(e) => update(current.item_id, { w: Number(e.target.value) })}
              className="min-w-0 flex-1 accent-[var(--ink)]"
            />
            <ToolButton
              label="Ingrandisci"
              onClick={() => update(current.item_id, { w: Math.min(1, current.w + 0.05) })}
            >
              <Plus className="size-4" />
            </ToolButton>
            <ToolButton label="Porta indietro" onClick={() => update(current.item_id, { z: Math.max(0, minZ - 1) })}>
              <SendToBack className="size-4" />
            </ToolButton>
            <ToolButton label="Porta avanti" onClick={() => update(current.item_id, { z: Math.min(100, maxZ + 1) })}>
              <BringToFront className="size-4" />
            </ToolButton>
            <ToolButton
              label="Togli dall'outfit"
              onClick={() => {
                onChange(placements.filter((p) => p.item_id !== current.item_id));
                setSelected(null);
              }}
              className="text-red-600 dark:text-red-400"
            >
              <Trash2 className="size-4" />
            </ToolButton>
          </>
        ) : (
          <p className="flex h-10 items-center px-2 text-xs text-muted">
            Tocca un capo sulla tela per spostarlo, ridimensionarlo o portarlo avanti.
          </p>
        )}
      </div>

      {/* Capi da aggiungere */}
      <section className="glass rounded-3xl p-3 shadow-lg shadow-black/5">
        <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
          {[{ id: "all" as const, plural: "Tutti" }, ...usedCategories].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`h-8 shrink-0 rounded-full border px-3 text-xs transition ${
                category === c.id ? "border-ink bg-ink text-background" : "border-line bg-surface/70 text-muted"
              }`}
            >
              {c.plural}
            </button>
          ))}
        </div>
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
          {shown.map((it) => {
            const on = placements.some((p) => p.item_id === it.id);
            return (
              <button
                key={it.id}
                type="button"
                title={it.name}
                aria-pressed={on}
                onClick={() => addItem(it)}
                className={`relative size-20 shrink-0 rounded-2xl border p-1.5 transition active:scale-95 ${
                  on ? "border-ink bg-surface" : "border-transparent bg-ink/[0.03] dark:bg-white/[0.04]"
                }`}
              >
                <Thumb item={it} />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ToolButton({ label, className = "", ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface transition active:scale-95 ${className}`}
    />
  );
}
