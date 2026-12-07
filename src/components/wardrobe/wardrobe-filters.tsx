"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, SEASONS, colorById, type ColorId } from "@/lib/wardrobe";

/** Ricerca (aggiorna l'URL mentre scrivi) + filtri per categoria, colore, stagione e archivio. */
export function WardrobeFilters({ archivedCount, colors }: { archivedCount: number; colors: ColorId[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const category = params.get("cat");
  const archived = params.get("archived") === "1";
  const color = params.get("colore");
  const season = params.get("stagione");
  const extra = (color ? 1 : 0) + (season ? 1 : 0);
  const [open, setOpen] = useState(extra > 0);

  const href = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const s = next.toString();
    return s ? `${pathname}?${s}` : pathname;
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  const onSearch = (value: string) => {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(() => router.replace(href({ q: value.trim() || null }), { scroll: false }));
    }, 300);
  };

  const chip = (active: boolean) =>
    `h-9 shrink-0 rounded-full px-4 text-sm font-medium leading-9 transition ${
      active ? "bg-ink text-background" : "glass text-muted hover:text-ink"
    }`;

  return (
    <div className="mb-5 flex flex-col gap-3">
      <div className="flex gap-2 md:max-w-md">
        <label className="glass flex h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-4">
          {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : <Search className="size-4 text-muted" />}
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Cerca per nome, tipo o marca"
            aria-label="Cerca nell'armadio"
            className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => onSearch("")} aria-label="Cancella ricerca" className="text-muted">
              <X className="size-4" />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Filtri per colore e stagione"
          className={`relative flex size-12 shrink-0 items-center justify-center rounded-2xl transition active:scale-95 ${
            open || extra ? "bg-ink text-background" : "glass text-ink"
          }`}
        >
          <SlidersHorizontal className="size-[18px]" />
          {extra > 0 && (
            <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white">
              {extra}
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="glass flex flex-col gap-4 rounded-3xl p-4 shadow-lg shadow-black/5 md:max-w-2xl">
          {colors.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted">Colore</p>
              <div className="flex flex-wrap gap-2">
                {colors.map((id) => {
                  const c = colorById(id);
                  const on = color === id;
                  return (
                    <Link
                      key={id}
                      href={href({ colore: on ? null : id })}
                      scroll={false}
                      title={c?.label}
                      aria-label={c?.label}
                      aria-current={on ? "true" : undefined}
                      className={`flex size-9 items-center justify-center rounded-full border transition active:scale-95 ${
                        on
                          ? "border-ink ring-2 ring-ink ring-offset-2 ring-offset-[var(--background)]"
                          : "border-black/10 dark:border-white/20"
                      }`}
                      style={{ background: c?.hex }}
                    >
                      {on && <Check className="size-4 mix-blend-difference text-white" strokeWidth={3} />}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted">Stagione</p>
            <div className="flex flex-wrap gap-2">
              {SEASONS.map((s) => (
                <Link
                  key={s.id}
                  href={href({ stagione: season === s.id ? null : s.id })}
                  scroll={false}
                  className={`h-9 rounded-full border px-4 text-sm leading-[2.125rem] transition ${
                    season === s.id ? "border-ink bg-ink text-background" : "border-line bg-surface text-ink"
                  }`}
                >
                  {s.label}
                </Link>
              ))}
            </div>
          </div>
          {extra > 0 && (
            <Link
              href={href({ colore: null, stagione: null })}
              scroll={false}
              className="self-start text-sm font-medium text-muted underline underline-offset-2"
            >
              Azzera colore e stagione
            </Link>
          )}
        </div>
      )}

      <nav
        aria-label="Filtra per categoria"
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:-mx-8 md:px-8 [scrollbar-width:none]"
      >
        <Link href={href({ cat: null, archived: null })} scroll={false} className={chip(!category && !archived)}>
          Tutti
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={href({ cat: c.id, archived: null })}
            scroll={false}
            className={chip(category === c.id && !archived)}
          >
            {c.plural}
          </Link>
        ))}
        {(archivedCount > 0 || archived) && (
          <Link href={href({ cat: null, archived: "1" })} scroll={false} className={chip(archived)}>
            Archiviati
          </Link>
        )}
      </nav>
    </div>
  );
}
