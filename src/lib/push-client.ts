"use client";

import { deletePushSubscription, savePushSubscription } from "@/app/(app)/profilo/push-actions";
import { GEO_COOKIE } from "@/lib/geo";

export type PushSupport = "ok" | "unsupported" | "needs-install";

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Su iPhone/iPad le notifiche funzionano solo con l'app aggiunta alla schermata Home. */
export function pushSupport(): PushSupport {
  if (isIos() && !isStandalone()) return "needs-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  return "ok";
}

/** Registrazione del service worker, se c'è (in sviluppo non viene registrato). */
async function registration() {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration("/")) ?? null;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function keyToBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Chiede il permesso e iscrive questo dispositivo alla notifica mattutina. */
export async function enablePush(): Promise<{ error?: string }> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return { error: "Notifiche non configurate sul server." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { error: "denied" };
  const reg = await registration();
  if (!reg) return { error: "Service worker non attivo: ricarica la pagina e riprova." };
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) }));
  const result = await savePushSubscription(sub.toJSON());
  if (!result.error) sessionStorage.setItem(SYNC_KEY, syncValue(sub));
  return result;
}

/** Disiscrive questo dispositivo. */
export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await deletePushSubscription(sub.endpoint);
  await sub.unsubscribe().catch(() => {});
}

const SYNC_KEY = "mm-push-sync";
const geoCookie = () => document.cookie.match(new RegExp(`(?:^|; )${GEO_COOKIE}=([^;]*)`))?.[1] ?? "";
const syncValue = (sub: PushSubscription) => `${sub.endpoint}|${geoCookie()}`;

/**
 * Aggiorna sul server l'iscrizione di questo dispositivo con l'ultima posizione (per il
 * meteo della notifica). Non fa nulla se le notifiche sono spente o se non è cambiato niente.
 */
export async function syncPush() {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const sub = await currentSubscription();
    if (!sub) return;
    const value = syncValue(sub);
    if (sessionStorage.getItem(SYNC_KEY) === value) return;
    const result = await savePushSubscription(sub.toJSON());
    if (!result.error) sessionStorage.setItem(SYNC_KEY, value);
  } catch {
    // Non essenziale: si riprova alla prossima apertura
  }
}

/** All'uscita dall'account: niente più notifiche, pagine e foto salvate offline cancellate. */
export async function cleanupDevice() {
  try {
    await disablePush();
  } catch {}
  sessionStorage.removeItem(SYNC_KEY);
  document.cookie = `${GEO_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  const reg = await registration().catch(() => null);
  reg?.active?.postMessage({ type: "clear" });
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith("mm-pages-") || k.startsWith("mm-images-")).map((k) => caches.delete(k)),
    );
  }
}
