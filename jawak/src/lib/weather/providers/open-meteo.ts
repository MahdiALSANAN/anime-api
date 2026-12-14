import {
  ProviderError,
  type AirQualityNow,
  type Forecast,
  type ForecastRequest,
  type WeatherDay,
  type WeatherHour,
  type WeatherProvider,
} from "../types";

/**
 * Open-Meteo (https://open-meteo.com)
 *  - Forecast API: current + hourly + daily, best-match models (ECMWF/GFS/ICON …).
 *  - Air Quality API: CAMS global model — US AQI, PM10, PM2.5 and **dust** (important for the Gulf).
 *  - Marine API: wave height for coastal points.
 * Free tier is for non-commercial use (< 10k calls/day). Commercial use needs an API plan:
 * set OPEN_METEO_API_KEY and the "customer-" hosts are used automatically.
 * Data licence: CC BY 4.0 — attribution is shown in the UI.
 */

const FORECAST_HOURLY = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "visibility",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "uv_index",
  "is_day",
] as const;

const FORECAST_CURRENT = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
] as const;

const FORECAST_DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "sunrise",
  "sunset",
  "uv_index_max",
  "precipitation_sum",
  "precipitation_probability_max",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "wind_direction_10m_dominant",
] as const;

type Num = number | null;
type Series = Record<string, Num[] | number[] | undefined>;

export interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  utc_offset_seconds: number;
  timezone: string;
  elevation?: number;
  current?: Record<string, Num> & { time: number };
  hourly?: Series & { time: number[] };
  daily?: Series & { time: number[] };
}

export interface OpenMeteoAirQualityResponse {
  current?: Record<string, Num> & { time: number };
  hourly?: Series & { time: number[] };
}

export interface OpenMeteoMarineResponse {
  hourly?: Series & { time: number[] };
}

function hosts(apiKey?: string) {
  const prefix = apiKey ? "customer-" : "";
  return {
    forecast: `https://${prefix}api.open-meteo.com/v1/forecast`,
    airQuality: `https://${prefix}air-quality-api.open-meteo.com/v1/air-quality`,
    marine: `https://${prefix}marine-api.open-meteo.com/v1/marine`,
  };
}

const num = (v: unknown): Num => (typeof v === "number" && Number.isFinite(v) ? v : null);
const at = (s: Series | undefined, key: string, i: number): Num => num((s?.[key] as Num[] | undefined)?.[i]);

/** Local YYYY-MM-DD for an epoch, using a fixed UTC offset (Gulf states have no DST). */
export function localDate(epoch: number, utcOffsetSeconds: number): string {
  return new Date((epoch + utcOffsetSeconds) * 1000).toISOString().slice(0, 10);
}

export function mapForecast(
  fc: OpenMeteoForecastResponse,
  aq: OpenMeteoAirQualityResponse | null,
  marine: OpenMeteoMarineResponse | null,
  fetchedAt: number,
  warnings: string[],
): Forecast {
  if (!fc.hourly?.time?.length || !fc.current) {
    throw new ProviderError("open-meteo", "incomplete forecast response");
  }
  const offset = fc.utc_offset_seconds ?? 0;

  const aqIndex = new Map<number, number>();
  aq?.hourly?.time?.forEach((t, i) => aqIndex.set(t, i));
  const marineIndex = new Map<number, number>();
  marine?.hourly?.time?.forEach((t, i) => marineIndex.set(t, i));
  const marineHasData = Boolean(
    marine?.hourly && (marine.hourly.wave_height as Num[] | undefined)?.some((v) => typeof v === "number"),
  );

  const hourly: WeatherHour[] = fc.hourly.time.map((epoch, i) => {
    const ai = aqIndex.get(epoch);
    const mi = marineIndex.get(epoch);
    const isDay = at(fc.hourly, "is_day", i);
    return {
      epoch,
      temperature: at(fc.hourly, "temperature_2m", i),
      apparentTemperature: at(fc.hourly, "apparent_temperature", i),
      humidity: at(fc.hourly, "relative_humidity_2m", i),
      precipitationProbability: at(fc.hourly, "precipitation_probability", i),
      precipitation: at(fc.hourly, "precipitation", i),
      weatherCode: at(fc.hourly, "weather_code", i),
      cloudCover: at(fc.hourly, "cloud_cover", i),
      visibility: at(fc.hourly, "visibility", i),
      windSpeed: at(fc.hourly, "wind_speed_10m", i),
      windDirection: at(fc.hourly, "wind_direction_10m", i),
      windGusts: at(fc.hourly, "wind_gusts_10m", i),
      uvIndex: at(fc.hourly, "uv_index", i),
      isDay: isDay == null ? null : isDay === 1,
      dust: ai == null ? null : at(aq?.hourly, "dust", ai),
      pm10: ai == null ? null : at(aq?.hourly, "pm10", ai),
      pm25: ai == null ? null : at(aq?.hourly, "pm2_5", ai),
      usAqi: ai == null ? null : at(aq?.hourly, "us_aqi", ai),
      waveHeight: mi == null ? null : at(marine?.hourly, "wave_height", mi),
    };
  });

  const daily: WeatherDay[] = (fc.daily?.time ?? []).map((epoch, i) => ({
    date: localDate(epoch, offset),
    epoch,
    weatherCode: at(fc.daily, "weather_code", i),
    tempMax: at(fc.daily, "temperature_2m_max", i),
    tempMin: at(fc.daily, "temperature_2m_min", i),
    apparentMax: at(fc.daily, "apparent_temperature_max", i),
    apparentMin: at(fc.daily, "apparent_temperature_min", i),
    precipitationSum: at(fc.daily, "precipitation_sum", i),
    precipitationProbabilityMax: at(fc.daily, "precipitation_probability_max", i),
    windSpeedMax: at(fc.daily, "wind_speed_10m_max", i),
    windGustsMax: at(fc.daily, "wind_gusts_10m_max", i),
    windDirectionDominant: at(fc.daily, "wind_direction_10m_dominant", i),
    uvIndexMax: at(fc.daily, "uv_index_max", i),
    sunrise: at(fc.daily, "sunrise", i),
    sunset: at(fc.daily, "sunset", i),
  }));

  const c = fc.current;
  // visibility / UV are hourly variables: take the hour containing "current".
  const currentHour = [...hourly].reverse().find((h) => h.epoch <= c.time) ?? hourly[0];
  const currentIsDay = num(c.is_day);

  let airQuality: AirQualityNow | null = null;
  if (aq?.current) {
    airQuality = {
      epoch: aq.current.time,
      usAqi: num(aq.current.us_aqi),
      europeanAqi: num(aq.current.european_aqi),
      pm10: num(aq.current.pm10),
      pm25: num(aq.current.pm2_5),
      dust: num(aq.current.dust),
      aerosolOpticalDepth: num(aq.current.aerosol_optical_depth),
    };
  }

  return {
    location: {
      lat: fc.latitude,
      lon: fc.longitude,
      timezone: fc.timezone,
      utcOffsetSeconds: offset,
      elevation: num(fc.elevation),
    },
    current: {
      epoch: c.time,
      temperature: num(c.temperature_2m),
      apparentTemperature: num(c.apparent_temperature),
      humidity: num(c.relative_humidity_2m),
      windSpeed: num(c.wind_speed_10m),
      windDirection: num(c.wind_direction_10m),
      windGusts: num(c.wind_gusts_10m),
      precipitation: num(c.precipitation),
      weatherCode: num(c.weather_code),
      cloudCover: num(c.cloud_cover),
      visibility: currentHour?.visibility ?? null,
      uvIndex: currentHour?.uvIndex ?? null,
      isDay: currentIsDay == null ? null : currentIsDay === 1,
    },
    hourly,
    daily,
    airQuality,
    marineAvailable: marineHasData,
    meta: {
      provider: "open-meteo",
      airQualityProvider: aq ? "open-meteo-cams" : null,
      marineProvider: marineHasData ? "open-meteo-marine" : null,
      fetchedAt,
      warnings,
      attribution: [{ name: "Open-Meteo.com (CC BY 4.0)", url: "https://open-meteo.com/" }],
    },
  };
}

// At most a few concurrent upstream calls per server instance (protects the provider's
// per-minute limits during builds and traffic spikes).
const MAX_CONCURRENT = 4;
let active = 0;
const waiting: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await withSlot(() => fetch(url, { signal: AbortSignal.timeout(9000), headers: { Accept: "application/json" } }));
  if (!res.ok) {
    let reason = res.statusText;
    try {
      reason = ((await res.json()) as { reason?: string }).reason ?? reason;
    } catch {}
    throw new ProviderError("open-meteo", `HTTP ${res.status}: ${reason}`, res.status);
  }
  return (await res.json()) as T;
}

export function buildOpenMeteoUrls(req: ForecastRequest, apiKey?: string) {
  const h = hosts(apiKey);
  const common = new URLSearchParams({
    latitude: req.lat.toFixed(4),
    longitude: req.lon.toFixed(4),
    timezone: "auto",
    timeformat: "unixtime",
  });
  if (apiKey) common.set("apikey", apiKey);

  const f = new URLSearchParams(common);
  f.set("current", FORECAST_CURRENT.join(","));
  f.set("hourly", FORECAST_HOURLY.join(","));
  f.set("daily", FORECAST_DAILY.join(","));
  f.set("forecast_days", String(Math.min(16, Math.max(1, req.days))));
  f.set("wind_speed_unit", "kmh");

  const a = new URLSearchParams(common);
  a.set("current", "us_aqi,european_aqi,pm10,pm2_5,dust,aerosol_optical_depth");
  a.set("hourly", "pm10,pm2_5,dust,us_aqi");
  a.set("forecast_days", String(Math.min(5, req.days)));

  const m = new URLSearchParams(common);
  m.set("hourly", "wave_height");
  m.set("forecast_days", String(Math.min(7, req.days)));

  return {
    forecast: `${h.forecast}?${f}`,
    airQuality: `${h.airQuality}?${a}`,
    marine: `${h.marine}?${m}`,
  };
}

export function createOpenMeteoProvider(apiKey?: string): WeatherProvider {
  return {
    id: "open-meteo",
    isConfigured: () => true, // works without a key (non-commercial tier)
    async getForecast(req) {
      const urls = buildOpenMeteoUrls(req, apiKey);
      const warnings: string[] = [];
      const [fc, aq, marine] = await Promise.allSettled([
        getJson<OpenMeteoForecastResponse>(urls.forecast),
        getJson<OpenMeteoAirQualityResponse>(urls.airQuality),
        req.marine ? getJson<OpenMeteoMarineResponse>(urls.marine) : Promise.resolve(null),
      ]);
      if (fc.status === "rejected") throw fc.reason;
      if (aq.status === "rejected") warnings.push("air-quality-unavailable");
      if (marine.status === "rejected") warnings.push("marine-unavailable");
      return mapForecast(
        fc.value,
        aq.status === "fulfilled" ? aq.value : null,
        marine.status === "fulfilled" ? marine.value : null,
        Date.now(),
        warnings,
      );
    },
  };
}
