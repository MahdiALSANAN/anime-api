import type { LatLon } from "./types";

const EARTH_RADIUS_KM = 6371.0088;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres (haversine). */
export function haversineKm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Bounding box around a point, used for providers that only accept rectangles. */
export function boundingBox(center: LatLon, radiusKm: number) {
  const dLat = radiusKm / 110.574;
  const dLon = radiusKm / (111.32 * Math.cos(toRad(center.lat)));
  return {
    low: { lat: center.lat - dLat, lon: center.lon - dLon },
    high: { lat: center.lat + dLat, lon: center.lon + dLon },
  };
}

/** Round coordinates to reduce precision (privacy + cache efficiency). 2 decimals ≈ 1.1 km. */
export function roundCoord(value: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function isValidLatLon(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/** Rough Gulf (GCC) bounding box — used to warn when a GPS position is outside coverage. */
export const GCC_BOUNDS = { minLat: 12.0, maxLat: 32.5, minLon: 34.0, maxLon: 60.5 };

export function isInsideGcc(p: LatLon): boolean {
  return (
    p.lat >= GCC_BOUNDS.minLat &&
    p.lat <= GCC_BOUNDS.maxLat &&
    p.lon >= GCC_BOUNDS.minLon &&
    p.lon <= GCC_BOUNDS.maxLon
  );
}

export function formatDistanceAr(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} م`;
  if (km < 10) return `${km.toFixed(1)} كم`;
  return `${Math.round(km)} كم`;
}
