import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env, siteUrl } from "@/lib/env";
import { roundCoord } from "@/lib/geo/distance";
import { logEvent } from "@/lib/observability/log";
import { getCategory } from "./categories";
import { createGooglePlacesProvider } from "./providers/google";
import { createOsmProvider } from "./providers/osm";
import type { NearbyQuery, Place, PlaceDetails, PlacesProvider, TextQuery } from "./types";

export type PlacesResult =
  | { ok: true; places: Place[]; provider: string; attribution: { name: string; url: string } }
  | { ok: false; reason: "not_configured" | "unsupported" | "error"; message: string };

const google = () => createGooglePlacesProvider(env.GOOGLE_MAPS_SERVER_KEY, env.GOOGLE_PLACES_FIELD_TIER);
const osm = () => createOsmProvider(env.OVERPASS_API_URL, `JAWAK/1.0 (+${siteUrl()})`);

/** Providers in priority order according to PLACES_PROVIDER. */
export function placesProviders(): PlacesProvider[] {
  const g = google();
  switch (env.PLACES_PROVIDER) {
    case "google":
      return g.isConfigured() ? [g] : [];
    case "osm":
      return [osm()];
    default:
      return g.isConfigured() ? [g, osm()] : [osm()];
  }
}

export function placesStatus() {
  return {
    mode: env.PLACES_PROVIDER,
    google: Boolean(env.GOOGLE_MAPS_SERVER_KEY),
    googleTier: env.GOOGLE_PLACES_FIELD_TIER,
    osm: env.PLACES_PROVIDER !== "google",
    routes: env.GOOGLE_ROUTES_ENABLED && Boolean(env.GOOGLE_MAPS_SERVER_KEY),
  };
}

// OSM data (ODbL) may be cached; Google Places content must not be stored, so it is never cached here.
async function osmNearbyCached(category: string, lat: number, lon: number, radiusKm: number, max: number): Promise<Place[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("places-osm");
  return osm().nearby({ category, center: { lat, lon }, radiusKm, rank: "distance", max });
}

async function runNearby(p: PlacesProvider, q: NearbyQuery): Promise<Place[]> {
  if (p.id === "osm") {
    const places = await osmNearbyCached(q.category, roundCoord(q.center.lat), roundCoord(q.center.lon), q.radiusKm, q.max);
    // distances were computed from the rounded centre: recompute from the real centre
    const { haversineKm } = await import("@/lib/geo/distance");
    return places
      .map((x) => ({ ...x, distanceKm: haversineKm(q.center, x) }))
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }
  return p.nearby(q);
}

export async function nearbyPlaces(q: NearbyQuery): Promise<PlacesResult> {
  if (!getCategory(q.category)) return { ok: false, reason: "unsupported", message: "تصنيف غير معروف" };
  const providers = placesProviders().filter((p) => p.supportsCategory(q.category) && !(p.id === "osm" && q.extraText));
  if (!providers.length) {
    return placesProviders().length
      ? { ok: false, reason: "unsupported", message: "هذا التصنيف غير مدعوم من مزود بيانات الأماكن الحالي" }
      : { ok: false, reason: "not_configured", message: "خدمة الأماكن غير مفعّلة بعد" };
  }
  let lastErr = "";
  for (const p of providers) {
    try {
      const places = await runNearby(p, q);
      return { ok: true, places, provider: p.id, attribution: p.attribution };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      logEvent("error", "places.nearby_failed", { provider: p.id, category: q.category, error: lastErr });
    }
  }
  return { ok: false, reason: "error", message: "تعذر جلب الأماكن حالياً، حاول لاحقاً" };
}

export async function textSearchPlaces(q: TextQuery): Promise<PlacesResult> {
  const providers = placesProviders();
  if (!providers.length) return { ok: false, reason: "not_configured", message: "خدمة الأماكن غير مفعّلة بعد" };
  for (const p of providers) {
    try {
      const places = await p.text(q);
      return { ok: true, places, provider: p.id, attribution: p.attribution };
    } catch (err) {
      logEvent("error", "places.text_failed", { provider: p.id, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { ok: false, reason: "error", message: "تعذر البحث حالياً، حاول لاحقاً" };
}

export async function placeDetails(id: string): Promise<{ place: PlaceDetails | null; attribution?: { name: string; url: string } }> {
  const provider = id.startsWith("osm:") ? osm() : id.startsWith("g:") ? google() : null;
  if (!provider || !provider.isConfigured()) return { place: null };
  try {
    return { place: await provider.details(id), attribution: provider.attribution };
  } catch (err) {
    logEvent("error", "places.details_failed", { provider: provider.id, error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
