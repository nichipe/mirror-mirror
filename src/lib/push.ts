import "server-only";
import { WebPushError, sendNotification, setVapidDetails } from "web-push";

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;

/** Le chiavi VAPID sono configurate (senza, le notifiche sono disattivate). */
export const pushEnabled = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

/**
 * Invia una notifica a un dispositivo. Restituisce "gone" se l'iscrizione non è più
 * valida (app disinstallata, permesso revocato): va cancellata.
 */
export async function sendPush(target: PushTarget, payload: PushPayload): Promise<"ok" | "gone" | "error"> {
  if (!configured) {
    setVapidDetails(
      process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_SITE_URL || "https://localhost",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );
    configured = true;
  }
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(payload),
      { TTL: 4 * 60 * 60, urgency: "normal" },
    );
    return "ok";
  } catch (e) {
    if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "gone";
    console.error("Invio notifica non riuscito", e instanceof Error ? e.message : e);
    return "error";
  }
}
