import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/lib/env";
import { roundCoord } from "@/lib/geo/distance";
import { logEvent } from "@/lib/observability/log";
import { createOpenMeteoProvider } from "./providers/open-meteo";
import { createWeatherApiProvider } from "./providers/weatherapi";
import type { Forecast, WeatherProvider } from "./types";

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

async function fetchForecastCached(providerId: string, lat: number, lon: number, days: number, marine: boolean): Promise<Forecast> {
  "use cache";
  cacheLife("weather");
  cacheTag("weather", `weather:${lat},${lon}`);
  const provider = providerById(providerId);
  if (!provider) throw new Error(`weather provider ${providerId} is not configured`);
  return provider.getForecast({ lat, lon, days, marine });
}

export type ForecastResult = { ok: true; data: Forecast } | { ok: false; error: string };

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
    try {
      const data = await fetchForecastCached(id, rLat, rLon, days, marine);
      return { ok: true, data };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      logEvent("error", "weather.provider_failed", { provider: id, error: lastError });
    }
  }
  return { ok: false, error: lastError };
}

export function weatherProvidersStatus() {
  return [
    { id: "open-meteo", configured: true, commercialKey: Boolean(env.OPEN_METEO_API_KEY), primary: env.WEATHER_PROVIDER === "open-meteo" },
    { id: "weatherapi", configured: Boolean(env.WEATHERAPI_KEY), primary: env.WEATHER_PROVIDER === "weatherapi" },
  ];
}
