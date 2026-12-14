import "server-only";
import { env } from "@/lib/env";
import type { LatLon } from "@/lib/geo/types";
import { logEvent } from "@/lib/observability/log";

/**
 * Google Routes API — Compute Route Matrix (driving time & road distance).
 * Only used when GOOGLE_ROUTES_ENABLED=true and a server key is set. Otherwise the UI shows
 * the straight-line distance (clearly labelled) and a "directions" link — never a guessed ETA.
 * Billing: per element (origins × destinations); TRAFFIC_UNAWARE uses the Essentials SKU.
 */
export interface MatrixElement {
  destinationIndex: number;
  durationSeconds: number | null;
  distanceKm: number | null;
}

export function routesEnabled(): boolean {
  return env.GOOGLE_ROUTES_ENABLED && Boolean(env.GOOGLE_MAPS_SERVER_KEY);
}

export async function drivingMatrix(origin: LatLon, destinations: LatLon[]): Promise<MatrixElement[] | null> {
  if (!routesEnabled() || !destinations.length) return null;
  try {
    const res = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": env.GOOGLE_MAPS_SERVER_KEY!,
        "X-Goog-FieldMask": "originIndex,destinationIndex,duration,distanceMeters,condition",
      },
      body: JSON.stringify({
        origins: [{ waypoint: { location: { latLng: { latitude: origin.lat, longitude: origin.lon } } } }],
        destinations: destinations.slice(0, 25).map((d) => ({
          waypoint: { location: { latLng: { latitude: d.lat, longitude: d.lon } } },
        })),
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
      }),
      signal: AbortSignal.timeout(9000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as { destinationIndex: number; duration?: string; distanceMeters?: number; condition?: string }[];
    return rows.map((r) => ({
      destinationIndex: r.destinationIndex,
      durationSeconds: r.condition === "ROUTE_EXISTS" && r.duration ? Number.parseInt(r.duration, 10) : null,
      distanceKm: r.condition === "ROUTE_EXISTS" && r.distanceMeters != null ? r.distanceMeters / 1000 : null,
    }));
  } catch (err) {
    logEvent("warn", "routes.matrix_failed", { error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
