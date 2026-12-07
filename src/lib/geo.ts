/**
 * Posizione del telefono, salvata in un cookie dal browser (solo se l'utente ha dato il
 * permesso) così che il server possa leggere il meteo del posto in cui ci si trova.
 * Le coordinate sono arrotondate a 2 decimali (~1 km): bastano per il meteo.
 */
export const GEO_COOKIE = "mm_geo";

export type Coords = { lat: number; lon: number };

export const roundCoord = (v: number) => Math.round(v * 100) / 100;

export const formatGeo = ({ lat, lon }: Coords) => `${roundCoord(lat)},${roundCoord(lon)}`;

export function parseGeo(value: string | undefined): Coords | null {
  const m = value?.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
