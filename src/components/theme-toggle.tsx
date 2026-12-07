"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { THEME_COLOR, type Theme } from "@/lib/theme";
import { setTheme } from "@/lib/theme.actions";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Tema effettivo: scelta salvata su <html data-theme> oppure tema del sistema. */
function readTheme(): Theme {
  const saved = document.documentElement.dataset.theme;
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  mql.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    mql.removeEventListener("change", onChange);
  };
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.setProperty("color-scheme", theme);
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", THEME_COLOR[theme]);
    meta.removeAttribute("media");
  });
}

/** Pulsante sole/luna: cambia il tema all'istante e salva la scelta in un cookie. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore<Theme | null>(subscribe, readTheme, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        void setTheme(next);
      }}
      aria-label={next === "dark" ? "Passa al tema scuro" : "Passa al tema chiaro"}
      title={next === "dark" ? "Tema scuro" : "Tema chiaro"}
      className={`glass flex size-10 items-center justify-center rounded-full text-ink shadow-lg shadow-black/5 transition active:scale-95 ${className}`}
    >
      {theme && <Icon className="size-[18px]" strokeWidth={1.9} />}
    </button>
  );
}
