import { NextResponse, type NextRequest } from "next/server";
import { computeAdvice } from "@/lib/advice";
import { pushEnabled, sendPush, type PushPayload } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";
import { isoDay } from "@/lib/wear";

/**
 * Notifica mattutina con il consiglio del giorno, chiamata dal cron di Vercel.
 *
 * Il cron è pianificato due volte (alle 5 e alle 6 UTC) perché l'ora italiana cambia tra
 * inverno ed estate: si invia solo quando a Roma sono le 7. `last_sent_on` evita doppioni.
 * Con `?force=1` (sempre con il segreto) si invia subito: utile per provarla.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SEND_HOUR = 7;

type Sub = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lat: number | null;
  lon: number | null;
  updated_at: string;
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }
  if (!pushEnabled()) return NextResponse.json({ skipped: "Chiavi VAPID mancanti" });

  const force = request.nextUrl.searchParams.get("force") === "1";
  const romeHour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }).format(new Date()),
  );
  if (!force && romeHour !== SEND_HOUR) return NextResponse.json({ skipped: `Ora di Roma: ${romeHour}` });

  const today = isoDay();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, lat, lon, updated_at, last_sent_on")
    .or(`last_sent_on.is.null,last_sent_on.lt.${today}`);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byUser = new Map<string, Sub[]>();
  for (const s of (data ?? []) as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  const result = { users: byUser.size, sent: 0, removed: 0, skipped: 0, failed: 0 };
  for (const [userId, subs] of byUser) {
    try {
      const payload = await morningPayload(admin, userId, subs, today);
      if (!payload) {
        result.skipped++;
        continue;
      }
      for (const s of subs) {
        const outcome = await sendPush(s, payload);
        if (outcome === "gone") {
          await admin.from("push_subscriptions").delete().eq("id", s.id);
          result.removed++;
        } else if (outcome === "ok") {
          await admin.from("push_subscriptions").update({ last_sent_on: today }).eq("id", s.id);
          result.sent++;
        } else result.failed++;
      }
    } catch (e) {
      console.error("Notifica mattutina non riuscita", userId, e instanceof Error ? e.message : e);
      result.failed++;
    }
  }
  return NextResponse.json(result);
}

const list = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;

/** Testo della notifica per un utente (null = niente da inviare). */
async function morningPayload(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  subs: Sub[],
  today: string,
): Promise<PushPayload | null> {
  // Già registrato cosa indossa oggi: niente notifica
  const { count } = await admin
    .from("wear_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("worn_on", today);
  if (count) return null;

  const base = { title: "Il tuo outfit del giorno", url: "/", tag: `mattino-${today}` };
  // Posizione più recente tra i dispositivi dell'utente
  const located = subs
    .filter((s) => s.lat !== null && s.lon !== null)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  if (!located) return { ...base, body: "Apri Mirror Mirror e scegli cosa indossare oggi." };

  const advice = await computeAdvice(admin, { lat: located.lat!, lon: located.lon! }, "Tutti i giorni", userId);
  if (advice.status !== "ok") return { ...base, body: "Apri Mirror Mirror e scegli cosa indossare oggi." };
  if (advice.missing) return null;

  const w = advice.weather;
  const rain = w.rainChance >= 30 ? `, pioggia al ${Math.round(w.rainChance)}%` : "";
  const weather = `${Math.round(w.min)}°–${Math.round(w.max)}°, ${w.label.toLowerCase()}${rain}.`;
  const first = advice.suggestions[0];
  if (!first) return { ...base, body: weather };
  const pieces = first.items.filter((i) => i.category !== "accessory").map((i) => i.name);
  return { ...base, body: `${weather} Oggi: ${list(pieces)}.` };
}
