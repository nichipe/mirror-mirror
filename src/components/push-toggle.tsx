"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { currentSubscription, disablePush, enablePush, pushSupport } from "@/lib/push-client";

type State = "loading" | "on" | "off" | "denied" | "unsupported" | "needs-install";

/** Interruttore della notifica mattutina per questo dispositivo. */
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const support = pushSupport();
      let next: State;
      if (support !== "ok") next = support;
      else if (Notification.permission === "denied") next = "denied";
      else next = Notification.permission === "granted" && (await currentSubscription()) ? "on" : "off";
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = () =>
    startTransition(async () => {
      setError(null);
      if (state === "on") {
        await disablePush();
        setState("off");
        return;
      }
      const result = await enablePush();
      if (result.error === "denied") setState(Notification.permission === "denied" ? "denied" : "off");
      else if (result.error) setError(result.error);
      else setState("on");
    });

  const on = state === "on";
  const disabled =
    pending || state === "loading" || state === "denied" || state === "unsupported" || state === "needs-install";
  const hint =
    state === "needs-install"
      ? "Su iPhone e iPad le notifiche funzionano solo con l'app aggiunta alla schermata Home."
      : state === "unsupported"
        ? "Questo browser non supporta le notifiche."
        : state === "denied"
          ? "Le notifiche sono bloccate: puoi consentirle dalle impostazioni del browser per questo sito."
          : "Verso le 7 ricevi il consiglio del giorno con il meteo di dove ti trovi. Vale per questo dispositivo.";

  return (
    <div className="glass flex flex-col gap-2 rounded-3xl px-4 py-3.5 shadow-lg shadow-black/5">
      <div className="flex items-center gap-3">
        {on ? <Bell className="size-5 shrink-0" /> : <BellOff className="size-5 shrink-0 text-muted" />}
        <span id="push-label" className="flex-1 text-sm font-medium">
          Notifica mattutina
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="push-label"
          aria-describedby="push-hint"
          disabled={disabled}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${
            on ? "bg-ink" : "bg-ink/15 dark:bg-white/20"
          }`}
        >
          <span
            className={`absolute top-1 flex size-5 items-center justify-center rounded-full bg-background shadow transition-all ${
              on ? "left-6" : "left-1"
            }`}
          >
            {(pending || state === "loading") && <Loader2 className="size-3 animate-spin text-muted" />}
          </span>
        </button>
      </div>
      <p id="push-hint" className="text-xs text-muted">
        {hint}
      </p>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
