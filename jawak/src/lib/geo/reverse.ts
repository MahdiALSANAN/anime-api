import "server-only";
import { env } from "@/lib/env";
import { logEvent } from "@/lib/observability/log";
import { citiesByDistance } from "./data";
import { isInsideGcc } from "./distance";
import type { City } from "./types";

export interface ReverseResult {
  inCoverage: boolean;
  /** Nearest city in JAWAK's catalogue (by real distance). */
  city: City | null;
  cityDistanceKm: number | null;
  /** From Google Geocoding when configured — never guessed. */
  locality?: string;
  district?: string;
  source: "catalogue" | "catalogue+google";
}

const MAX_CITY_KM = 90;

/**
 * Reverse geocoding = nearest catalogue city by haversine distance (always available)
 * + optional district/locality names from Google Geocoding API.
 * Coordinates are used only for this request and are not stored.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<ReverseResult> {
  const nearest = citiesByDistance({ lat, lon }, { limit: 1 })[0];
  const inCoverage = isInsideGcc({ lat, lon }) && Boolean(nearest && nearest.distanceKm <= MAX_CITY_KM);
  const base: ReverseResult = {
    inCoverage,
    city: inCoverage ? nearest.city : null,
    cityDistanceKm: nearest ? Math.round(nearest.distanceKm * 10) / 10 : null,
    source: "catalogue",
  };
  if (!inCoverage || !env.GOOGLE_MAPS_SERVER_KEY) return base;

  try {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("latlng", `${lat.toFixed(5)},${lon.toFixed(5)}`);
    url.searchParams.set("language", "ar");
    url.searchParams.set("result_type", "sublocality|neighborhood|locality");
    url.searchParams.set("key", env.GOOGLE_MAPS_SERVER_KEY);
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      status: string;
      results?: { address_components: { long_name: string; types: string[] }[] }[];
    };
    if (json.status !== "OK" || !json.results?.length) return base;
    const comps = json.results.flatMap((r) => r.address_components);
    const find = (...types: string[]) => comps.find((c) => types.some((t) => c.types.includes(t)))?.long_name;
    return {
      ...base,
      district: find("neighborhood", "sublocality_level_1", "sublocality"),
      locality: find("locality"),
      source: "catalogue+google",
    };
  } catch (err) {
    logEvent("warn", "geocode.reverse_failed", { error: err instanceof Error ? err.message : String(err) });
    return base;
  }
}
