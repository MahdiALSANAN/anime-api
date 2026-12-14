import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env, siteUrl } from "@/lib/env";
import { roundCoord } from "@/lib/geo/distance";
import { logEvent } from "@/lib/observability/log";
import { getCategory } from "./categories";
import { createGeoapifyProvider } from "./providers/geoapify";
import { createGooglePlacesProvider } from "./providers/google";
import { createOsmProvider } from "./providers/osm";
import type { NearbyQuery, Place, PlaceDetails, PlacesProvider, TextQuery } from "./types";

export type PlacesResult =
  | { ok: true; places: Place[]; provider: string; attribution: { name: string; url: string } }
  | { ok: false; reason: "not_configured" | "unsupported" | "error"; message: string };

const google = () => createGooglePlacesProvider(env.GOOGLE_MAPS_SERVER_KEY, env.GOOGLE_PLACES_FIELD_TIER);
const osm = () => createOsmProvider(env.OVERPASS_API_URL, `JAWAK/1.0 (+${siteUrl()})`);
// One instance per server process so its concurrency limiter is shared between requests.
let geoapifyInstance: PlacesProvider | undefined;
const geoapify = () => (geoapifyInstance ??= createGeoapifyProvider(env.GEOAPIFY_API_KEY));

/** Providers in priority order according to PLACES_PROVIDER. */
export function placesProviders(): PlacesProvider[] {
  const g = google();
  const geo = geoapify();
  switch (env.PLACES_PROVIDER) {
    case "google":
      return g.isConfigured() ? [g] : [];
    case "geoapify":
      return geo.isConfigured() ? [geo] : [];
    case "osm":
      return [osm()];
    default:
      return [g, geo].filter((p) => p.isConfigured()).concat(osm());
  }
}

export function placesStatus() {
  return {
    mode: env.PLACES_PROVIDER,
    google: Boolean(env.GOOGLE_MAPS_SERVER_KEY),
    geoapify: Boolean(env.GEOAPIFY_API_KEY),
    googleTier: env.GOOGLE_PLACES_FIELD_TIER,
    osm: env.PLACES_PROVIDER === "osm" || env.PLACES_PROVIDER === "auto",
    routes: env.GOOGLE_ROUTES_ENABLED && Boolean(env.GOOGLE_MAPS_SERVER_KEY),
  };
}

// OSM data (ODbL) and Geoapify results (OSM-based; caching allowed by Geoapify) may be cached.
// Google Places content must not be stored, so it is never cached here.
async function openDataNearbyCached(
  provider: "osm" | "geoapify",
  category: string,
  lat: number,
  lon: number,
  radiusKm: number,
  max: number,
): Promise<{ ok: true; places: Place[] } | { ok: false; error: string }> {
  "use cache";
  cacheTag(`places-${provider}`);
  const p = provider === "osm" ? osm() : geoapify();
  try {
    const places = await p.nearby({ category, center: { lat, lon }, radiusKm, rank: "distance", max });
    cacheLife("hours");
    return { ok: true, places };
  } catch (err) {
    // Errors thrown inside "use cache" lose their message in production: return it instead,
    // and keep the failure cached only briefly.
    cacheLife("seconds");
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function runNearby(p: PlacesProvider, q: NearbyQuery): Promise<Place[]> {
  if (p.id === "osm" || p.id === "geoapify") {
    const res = await openDataNearbyCached(p.id, q.category, roundCoord(q.center.lat), roundCoord(q.center.lon), q.radiusKm, q.max);
    if (!res.ok) throw new Error(res.error);
    const places = res.places;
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
  const providers = placesProviders().filter((p) => p.supportsCategory(q.category) && !(p.id !== "google" && q.extraText));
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
  const provider = id.startsWith("osm:") ? osm() : id.startsWith("geo:") ? geoapify() : id.startsWith("g:") ? google() : null;
  if (!provider || !provider.isConfigured()) return { place: null };
  try {
    return { place: await provider.details(id), attribution: provider.attribution };
  } catch (err) {
    logEvent("error", "places.details_failed", { provider: provider.id, error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
