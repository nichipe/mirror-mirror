"use client";

import { useOptimistic, useSyncExternalStore, useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import type { Theme } from "@/lib/theme";
import { setTheme } from "@/lib/theme.actions";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Chiaro", icon: Sun },
  { value: "dark", label: "Scuro", icon: Moon },
];

const query = "(prefers-color-scheme: dark)";
function subscribe(cb: () => void) {
  const mql = window.matchMedia(query);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

/** Selettore tema Chiaro / Scuro. `value` è la scelta salvata (undefined = segue il sistema). */
export function ThemeSwitch({ value, className = "" }: { value?: Theme; className?: string }) {
  const systemDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
  const [, startTransition] = useTransition();
  const [saved, setSaved] = useOptimistic(value);
  const current: Theme = saved ?? (systemDark ? "dark" : "light");

  const choose = (theme: Theme) => {
    startTransition(async () => {
      setSaved(theme);
      await setTheme(theme);
    });
  };

  return (
    <div
      role="radiogroup"
      aria-label="Tema"
      className={`glass inline-flex rounded-full p-1 text-xs font-medium ${className}`}
    >
      {OPTIONS.map(({ value: v, label, icon: Icon }) => {
        const active = current === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => (saved !== v ? choose(v) : undefined)}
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
