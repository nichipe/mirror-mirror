"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

/** Errore in una schermata dell'app: messaggio comprensibile, con "Riprova". */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="pt-6">
      <div className="glass mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center shadow-lg shadow-black/5">
        <TriangleAlert className="size-10 text-muted" strokeWidth={1.5} />
        <h1 className="text-lg font-semibold">Qualcosa è andato storto</h1>
        <p className="text-sm text-muted">
          Non è stato possibile caricare questa schermata. Riprova tra un momento.
          {error.digest && <span className="mt-2 block text-xs">Codice: {error.digest}</span>}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-background active:scale-95"
          >
            <RotateCcw className="size-4" /> Riprova
          </button>
          <Link href="/" className="glass inline-flex h-11 items-center rounded-full px-5 text-sm font-medium">
            Vai a Oggi
          </Link>
        </div>
      </div>
    </div>
  );
}
