import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/lib/env";
import { roundCoord } from "@/lib/geo/distance";
import { logEvent } from "@/lib/observability/log";
import { createOpenMeteoProvider } from "./providers/open-meteo";
import { createWeatherApiProvider } from "./providers/weatherapi";
import { ProviderError, type Forecast, type WeatherProvider } from "./types";

/**
 * Weather service: provider selection, fallback and caching.
 *
 * Caching strategy (keeps API usage and cost low):
 *  - Coordinates are rounded to 2 decimals (~1 km) so nearby users share one cache entry
 *    and precise user coordinates are never sent to the provider or stored.
 *  - Results are cached with the "weather" cacheLife profile (fresh 15 min, see next.config.ts).
 *    Open-Meteo's models update hourly, so polling faster gains nothing.
 *  - Clients refresh every 15 minutes only while the tab is visible.
 */

function providerById(id: string): WeatherProvider | null {
  switch (id) {
    case "open-meteo":
      return createOpenMeteoProvider(env.OPEN_METEO_API_KEY);
    case "weatherapi":
      return env.WEATHERAPI_KEY ? createWeatherApiProvider(env.WEATHERAPI_KEY) : null;
    default:
      return null;
  }
}

type Fetched = { ok: true; data: Forecast } | { ok: false; error: string; status?: number };

/**
 * Returns a value instead of throwing: errors thrown inside "use cache" lose their details in
 * production. Failures are cached for seconds only, successes with the "weather" profile.
 */
async function fetchForecastCached(providerId: string, lat: number, lon: number, days: number, marine: boolean): Promise<Fetched> {
  "use cache";
  cacheTag("weather", `weather:${lat},${lon}`);
  const provider = providerById(providerId);
  if (!provider) {
    cacheLife("seconds");
    return { ok: false, error: `weather provider ${providerId} is not configured` };
  }
  try {
    const data = await provider.getForecast({ lat, lon, days, marine });
    cacheLife("weather");
    return { ok: true, data };
  } catch (err) {
    cacheLife("seconds");
    return { ok: false, error: err instanceof Error ? err.message : String(err), status: err instanceof ProviderError ? err.status : undefined };
  }
}

export type ForecastResult = { ok: true; data: Forecast } | { ok: false; error: string };

/** Simple circuit breaker: after a rate-limit (429) or auth error, skip that provider for a while. */
const cooldownUntil = new Map<string, number>();
const nowMs = () => performance.timeOrigin + performance.now();
const COOLDOWN_MS: Record<number, number> = { 429: 10 * 60_000, 401: 30 * 60_000, 403: 30 * 60_000 };

export async function getForecast(
  lat: number,
  lon: number,
  opts: { days?: number; marine?: boolean } = {},
): Promise<ForecastResult> {
  const rLat = roundCoord(lat);
  const rLon = roundCoord(lon);
  const days = opts.days ?? 7;
  const marine = opts.marine ?? true;
  const chain = [env.WEATHER_PROVIDER, env.WEATHER_FALLBACK_PROVIDER].filter(
    (p, i, arr) => p !== "none" && arr.indexOf(p) === i,
  );
  let lastError = "no weather provider configured";
  for (const id of chain) {
    // Not during `next build`: prerendering renders each page twice and both passes must
    // call the same cached functions.
    if (process.env.NEXT_PHASE !== "phase-production-build" && (cooldownUntil.get(id) ?? 0) > nowMs()) {
      lastError = `${id} temporarily paused after provider errors`;
      continue;
    }
    const r = await fetchForecastCached(id, rLat, rLon, days, marine);
    if (r.ok) return r;
    lastError = r.error;
    if (r.status && COOLDOWN_MS[r.status]) cooldownUntil.set(id, nowMs() + COOLDOWN_MS[r.status]);
    logEvent("error", "weather.provider_failed", { provider: id, status: r.status ?? null, error: lastError });
  }
  return { ok: false, error: lastError };
}

export function weatherProvidersStatus() {
  return [
    { id: "open-meteo", configured: true, commercialKey: Boolean(env.OPEN_METEO_API_KEY), primary: env.WEATHER_PROVIDER === "open-meteo" },
    { id: "weatherapi", configured: Boolean(env.WEATHERAPI_KEY), primary: env.WEATHER_PROVIDER === "weatherapi" },
  ];
}
