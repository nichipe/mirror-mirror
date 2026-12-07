"use client";

import { useOptimistic, useTransition } from "react";
import { Image as ImageIcon, Square } from "lucide-react";
import type { Look } from "@/lib/look";
import { setLook } from "@/lib/look.actions";

const OPTIONS: { value: Look; label: string; icon: typeof Square }[] = [
  { value: "photo", label: "Sfondo", icon: ImageIcon },
  { value: "minimal", label: "Minimal", icon: Square },
];

/** Selettore Sfondo / Minimal per la pagina di accesso. */
export function LookSwitch({ value, className = "" }: { value: Look; className?: string }) {
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(value);

  const choose = (look: Look) => {
    startTransition(async () => {
      setCurrent(look);
      await setLook(look);
    });
  };

  return (
    <div
      role="radiogroup"
      aria-label="Stile della pagina di accesso"
      className={`inline-flex rounded-full border border-line bg-surface/70 p-1 text-xs font-medium backdrop-blur ${className}`}
    >
      {OPTIONS.map(({ value: v, label, icon: Icon }) => {
        const active = current === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => !active && choose(v)}
            className={`flex h-8 items-center gap-1.5 rounded-full px-3 transition ${
              active ? "bg-ink text-background" : "text-muted hover:text-ink"
            }`}
          >
            <Icon className="size-3.5" strokeWidth={2} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
