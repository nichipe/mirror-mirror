import Link from "next/link";
import type { ReactNode } from "react";

/** Pulsante d'azione flottante, sopra la barra di navigazione. */
export function Fab({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="fixed right-5 z-20 flex size-14 items-center justify-center rounded-full bg-ink text-background shadow-xl shadow-black/25 transition active:scale-95 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] md:right-[calc(50%-15rem)]"
    >
      {children}
    </Link>
  );
}

/** Link "indietro" in cima alle pagine di dettaglio. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="glass -ml-1 inline-flex h-10 items-center gap-1 rounded-full pl-2 pr-4 text-sm font-medium shadow-lg shadow-black/5"
    >
      {children}
    </Link>
  );
}
