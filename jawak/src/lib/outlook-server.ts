import "server-only";
import { cacheLife } from "next/cache";
import { buildOutlook, type Outlook } from "@/lib/outlook";
import { getActivityRules } from "@/lib/scoring/load";
import { getForecast } from "@/lib/weather/service";

/**
 * Server-rendered outlook for a fixed point (city pages). Uses the observation time as
 * "now" so the cached render is internally consistent; the client refreshes it live.
 * On provider failure the result is cached for seconds only and the page shows a clear notice.
 */
export async function getCachedOutlook(lat: number, lon: number, marine: boolean): Promise<Outlook | null> {
  "use cache";
  const [fc, rules] = await Promise.all([getForecast(lat, lon, { days: 7, marine }), getActivityRules()]);
  if (!fc.ok) {
    cacheLife("seconds");
    return null;
  }
  cacheLife("weather");
  return buildOutlook(fc.data, rules, fc.data.current.epoch, { trimHours: 48 });
}
