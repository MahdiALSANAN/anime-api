import type { LatLon } from "@/lib/geo/types";

/** Official Google Maps URL for directions (no key required, opens the app on mobile). */
export function directionsUrl(dest: LatLon & { placeId?: string; name?: string }, origin?: LatLon): string {
  const p = new URLSearchParams({ api: "1", destination: `${dest.lat},${dest.lon}`, travelmode: "driving" });
  if (dest.placeId) p.set("destination_place_id", dest.placeId);
  if (origin) p.set("origin", `${origin.lat},${origin.lon}`);
  return `https://www.google.com/maps/dir/?${p}`;
}

export function multiStopDirectionsUrl(origin: LatLon, stops: LatLon[]): string | null {
  if (!stops.length) return null;
  const dest = stops[stops.length - 1];
  const p = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lon}`,
    destination: `${dest.lat},${dest.lon}`,
    travelmode: "driving",
  });
  const mid = stops.slice(0, -1).slice(0, 9); // Google Maps URLs accept up to 9 waypoints
  if (mid.length) p.set("waypoints", mid.map((s) => `${s.lat},${s.lon}`).join("|"));
  return `https://www.google.com/maps/dir/?${p}`;
}
