"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";

type Platform = "installed" | "ios" | "other";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "mm-install-hint-dismissed";

function detectPlatform(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}

const noop = () => () => {};

/**
 * Spiega come installare l'app: istruzioni manuali su iPhone/iPad (Safari non ha un
 * prompt automatico), pulsante "Installa" su Android/Chrome/Edge. Nascosto se l'app è
 * già installata o se l'utente lo chiude.
 */
export function InstallHint() {
  const platform = useSyncExternalStore<Platform | null>(noop, detectPlatform, () => null);
  const dismissedAtLoad = useSyncExternalStore(
    noop,
    () => localStorage.getItem(DISMISS_KEY) === "1",
    () => true,
  );
  const [dismissed, setDismissed] = useState(false);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (dismissed || dismissedAtLoad || !platform || platform === "installed") return null;
  if (platform === "other" && !promptEvent) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <aside className="relative mt-8 rounded-2xl border border-line bg-surface/80 p-4 pr-11 text-sm backdrop-blur">
      <button
        type="button"
        onClick={dismiss}
        aria-label="Chiudi"
        className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full text-muted hover:text-ink"
      >
        <X className="size-4" />
      </button>
      <p className="font-medium">Installa Mirror Mirror</p>
      {platform === "ios" ? (
        <ol className="mt-2 space-y-1.5 text-muted">
          <li className="flex items-center gap-1.5">
            1. Tocca <Share className="inline size-4 text-ink" aria-label="Condividi" /> <b className="font-medium text-ink">Condividi</b> nella barra di Safari
          </li>
          <li className="flex items-center gap-1.5">
            2. Scegli <SquarePlus className="inline size-4 text-ink" aria-hidden /> <b className="font-medium text-ink">Aggiungi alla schermata Home</b>
          </li>
        </ol>
      ) : (
        <>
          <p className="mt-1 text-muted">Aggiungila alla schermata Home per aprirla come un&apos;app.</p>
          <button
            type="button"
            onClick={async () => {
              await promptEvent?.prompt();
              setPromptEvent(null);
            }}
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 font-medium text-background"
          >
            <Download className="size-4" /> Installa
          </button>
        </>
      )}
    </aside>
  );
}
