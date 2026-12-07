"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/wardrobe";

/** Ricerca (aggiorna l'URL mentre scrivi) + filtri per categoria e archivio. */
export function WardrobeFilters({ archivedCount }: { archivedCount: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const category = params.get("cat");
  const archived = params.get("archived") === "1";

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
      <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4 md:max-w-md">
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

      <nav aria-label="Filtra per categoria" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:-mx-8 md:px-8 [scrollbar-width:none]">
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
