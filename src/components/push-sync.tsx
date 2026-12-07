"use client";

import { useEffect } from "react";
import { syncPush } from "@/lib/push-client";

/** All'apertura dell'app aggiorna l'iscrizione alle notifiche (posizione per il meteo). */
export function PushSync() {
  useEffect(() => {
    syncPush();
  }, []);
  return null;
}
