"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2, LocateFixed, MapPinOff } from "lucide-react";
import { GEO_COOKIE, formatGeo } from "@/lib/geo";
import { syncPush } from "@/lib/push-client";

type State = "checking" | "prompt" | "locating" | "denied" | "unsupported" | "error";

const readCookie = () => document.cookie.match(new RegExp(`(?:^|; )${GEO_COOKIE}=([^;]*)`))?.[1];
const writeCookie = (value: string) =>
  (document.cookie = `${GEO_COOKIE}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`);
const clearCookie = () => (document.cookie = `${GEO_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`);

/**
 * Legge la posizione del telefono (solo con il permesso dell'utente) e la passa al server
 * in un cookie, per il meteo del posto in cui ci si trova. Senza permesso i consigli del
 * giorno restano disattivati.
 *
 * Con `hasPosition` la posizione è già nota: il componente non mostra nulla e si limita ad
 * aggiornarla (o a toglierla se il permesso è stato revocato).
 */
export function LocationGate({ hasPosition }: { hasPosition: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>("checking");

  const disable = useCallback(
    (next: State) => {
      const had = !!readCookie();
      clearCookie();
      setState(next);
      if (had) {
        router.refresh();
        syncPush();
      }
    },
    [router],
  );

  const locate = useCallback(() => {
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const value = formatGeo({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        const changed = readCookie() !== value;
        writeCookie(value);
        setState("checking");
        if (changed || !hasPosition) router.refresh();
        if (changed) syncPush();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) disable("denied");
        else setState(hasPosition ? "checking" : "error");
      },
      { enableHighAccuracy: false, maximumAge: 15 * 60_000, timeout: 15_000 },
    );
  }, [disable, hasPosition, router]);

  useEffect(() => {
    let cancelled = false;
    let status: PermissionStatus | null = null;
    const apply = (s: PermissionState) => {
      if (cancelled) return;
      if (s === "denied") disable("denied");
      else if (s === "granted" || hasPosition) locate();
      else setState("prompt");
    };
    (async () => {
      if (!("geolocation" in navigator)) return disable("unsupported");
      try {
        status = await navigator.permissions.query({ name: "geolocation" });
        apply(status.state);
        status.onchange = () => apply(status!.state);
      } catch {
        // Safari meno recente non conosce la Permissions API per la posizione: si chiede al tocco
        apply("prompt");
      }
    })();
    return () => {
      cancelled = true;
      if (status) status.onchange = null;
    };
  }, [disable, hasPosition, locate]);

  if (hasPosition) return null;

  return (
    <section className="glass flex flex-col items-center gap-3 rounded-3xl px-6 py-8 text-center shadow-lg shadow-black/5">
      {state === "denied" || state === "unsupported" ? (
        <>
          <MapPinOff className="size-9 text-muted" strokeWidth={1.5} />
          <h2 className="font-medium">Consigli del giorno disattivati</h2>
          <p className="max-w-sm text-sm text-muted">
            {state === "denied"
              ? "Per proporti cosa indossare con il meteo di dove ti trovi serve la posizione. Puoi consentirla dalle impostazioni del browser per questo sito."
              : "Questo browser non permette di leggere la posizione."}
          </p>
        </>
      ) : (
        <>
          <LocateFixed className="size-9 text-muted" strokeWidth={1.5} />
          <h2 className="font-medium">Il tuo outfit del giorno</h2>
          <p className="max-w-sm text-sm text-muted">
            {state === "error"
              ? "Non sono riuscito a trovare la tua posizione. Riprova tra poco."
              : "Usa la posizione del telefono: ti proporrò cosa indossare in base al meteo di dove ti trovi."}
          </p>
          <button
            type="button"
            onClick={locate}
            disabled={state === "locating" || state === "checking"}
            className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-background transition active:scale-95 disabled:opacity-60"
          >
            {state === "locating" || state === "checking" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LocateFixed className="size-4" />
            )}
            {state === "error" ? "Riprova" : "Usa la mia posizione"}
          </button>
        </>
      )}
    </section>
  );
}
