import "server-only";
import type { Coords } from "@/lib/geo";

/** Meteo del giorno nel punto indicato (dati Open-Meteo). */
export type Weather = {
  /** Temperatura attuale e percepita (°C). */
  now: number;
  feelsNow: number;
  min: number;
  max: number;
  /** Temperature percepite (vento e umidità compresi). */
  feelsMin: number;
  feelsMax: number;
  /** Probabilità massima di pioggia (%) e millimetri previsti. */
  rainChance: number;
  rainMm: number;
  /** Vento massimo (km/h). */
  wind: number;
  code: number;
  label: string;
};

/** Pioggia abbastanza probabile da cambiare la scelta dei capi. */
export const isRainy = (w: Weather) => w.rainChance >= 50 || w.rainMm >= 2;

/** Temperatura "di riferimento" della giornata, sbilanciata verso le ore calde. */
export const dayTemperature = (w: Weather) => w.feelsMin * 0.4 + w.feelsMax * 0.6;

const LABELS: [number[], string][] = [
  [[0], "Sereno"],
  [[1], "Poco nuvoloso"],
  [[2], "Parzialmente nuvoloso"],
  [[3], "Coperto"],
  [[45, 48], "Nebbia"],
  [[51, 53, 55, 56, 57], "Pioviggine"],
  [[61, 63, 66, 80, 81], "Pioggia"],
  [[65, 67, 82], "Pioggia forte"],
  [[71, 73, 75, 77, 85, 86], "Neve"],
  [[95, 96, 99], "Temporale"],
];

export const weatherLabel = (code: number) => LABELS.find(([codes]) => codes.includes(code))?.[1] ?? "—";

// Le previsioni cambiano lentamente: le teniamo in memoria 30 minuti per posizione.
const TTL = 30 * 60_000;
const cache = new Map<string, { at: number; data: Weather }>();

export async function getWeather({ lat, lon }: Coords): Promise<Weather | null> {
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,apparent_temperature,weather_code",
    daily: [
      "temperature_2m_min",
      "temperature_2m_max",
      "apparent_temperature_min",
      "apparent_temperature_max",
      "precipitation_probability_max",
      "precipitation_sum",
      "wind_speed_10m_max",
      "weather_code",
    ].join(","),
    timezone: "auto",
    forecast_days: "1",
  }).toString();

  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      current: { temperature_2m: number; apparent_temperature: number; weather_code: number };
      daily: Record<string, (number | null)[]>;
    };
    const d = (k: string) => json.daily[k]?.[0] ?? 0;
    const code = d("weather_code");
    const data: Weather = {
      now: json.current.temperature_2m,
      feelsNow: json.current.apparent_temperature,
      min: d("temperature_2m_min"),
      max: d("temperature_2m_max"),
      feelsMin: d("apparent_temperature_min"),
      feelsMax: d("apparent_temperature_max"),
      rainChance: d("precipitation_probability_max"),
      rainMm: d("precipitation_sum"),
      wind: d("wind_speed_10m_max"),
      code,
      label: weatherLabel(code),
    };
    cache.set(key, { at: Date.now(), data });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return data;
  } catch (e) {
    console.error("Meteo non disponibile", e instanceof Error ? e.message : e);
    return null;
  }
}
