import { usAqiFromConcentrations } from "../aqi";
import { ProviderError, type Forecast, type WeatherHour, type WeatherProvider } from "../types";

/**
 * WeatherAPI.com — optional secondary provider (needs WEATHERAPI_KEY).
 * Free plan: 3-day forecast; paid plans up to 14 days. No dust or marine data here.
 * Condition codes are mapped to the WMO codes used across JAWAK.
 */

const CODE_MAP: Record<number, number> = {
  1000: 0, 1003: 2, 1006: 3, 1009: 3, 1030: 45, 1063: 80, 1066: 71, 1069: 66, 1072: 56,
  1087: 95, 1114: 75, 1117: 75, 1135: 45, 1147: 48, 1150: 51, 1153: 51, 1168: 56, 1171: 57,
  1180: 61, 1183: 61, 1186: 63, 1189: 63, 1192: 65, 1195: 65, 1198: 66, 1201: 67, 1204: 66,
  1207: 67, 1210: 71, 1213: 71, 1216: 73, 1219: 73, 1222: 75, 1225: 75, 1237: 77, 1240: 80,
  1243: 81, 1246: 82, 1249: 85, 1252: 86, 1255: 85, 1258: 86, 1261: 77, 1264: 77, 1273: 95,
  1276: 95, 1279: 95, 1282: 95,
};

interface WaHour {
  time_epoch: number;
  temp_c: number;
  feelslike_c: number;
  humidity: number;
  chance_of_rain: number;
  precip_mm: number;
  cloud: number;
  vis_km: number;
  wind_kph: number;
  wind_degree: number;
  gust_kph: number;
  uv: number;
  is_day: number;
  condition: { code: number };
}

export interface WeatherApiResponse {
  location: { lat: number; lon: number; tz_id: string; localtime_epoch: number; localtime: string };
  current: {
    last_updated_epoch: number;
    temp_c: number;
    feelslike_c: number;
    humidity: number;
    wind_kph: number;
    wind_degree: number;
    gust_kph: number;
    precip_mm: number;
    cloud: number;
    vis_km: number;
    uv: number;
    is_day: number;
    condition: { code: number };
    air_quality?: { pm10?: number; pm2_5?: number };
  };
  forecast: {
    forecastday: {
      date: string;
      date_epoch: number;
      day: {
        maxtemp_c: number;
        mintemp_c: number;
        totalprecip_mm: number;
        daily_chance_of_rain: number;
        maxwind_kph: number;
        uv: number;
        condition: { code: number };
      };
      astro: { sunrise: string; sunset: string };
      hour: WaHour[];
    }[];
  };
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const wmo = (code: number | undefined) => (code == null ? null : (CODE_MAP[code] ?? null));

function parseClock(date: string, clock: string, offsetSeconds: number): number | null {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(clock.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const localMs = Date.parse(`${date}T${String(h).padStart(2, "0")}:${m[2]}:00Z`);
  return Math.round(localMs / 1000 - offsetSeconds);
}

export function mapWeatherApi(r: WeatherApiResponse, fetchedAt: number): Forecast {
  const localMs = Date.parse(r.location.localtime.replace(" ", "T") + ":00Z");
  const offset = Math.round((localMs / 1000 - r.location.localtime_epoch) / 900) * 900;
  const hours: WeatherHour[] = r.forecast.forecastday.flatMap((d) =>
    d.hour.map((h) => ({
      epoch: h.time_epoch,
      temperature: n(h.temp_c),
      apparentTemperature: n(h.feelslike_c),
      humidity: n(h.humidity),
      precipitationProbability: n(h.chance_of_rain),
      precipitation: n(h.precip_mm),
      weatherCode: wmo(h.condition?.code),
      cloudCover: n(h.cloud),
      visibility: h.vis_km == null ? null : h.vis_km * 1000,
      windSpeed: n(h.wind_kph),
      windDirection: n(h.wind_degree),
      windGusts: n(h.gust_kph),
      uvIndex: n(h.uv),
      isDay: h.is_day == null ? null : h.is_day === 1,
      dust: null,
      pm10: null,
      pm25: null,
      usAqi: null,
      waveHeight: null,
    })),
  );
  const c = r.current;
  const pm10 = n(c.air_quality?.pm10);
  const pm25 = n(c.air_quality?.pm2_5);
  return {
    location: { lat: r.location.lat, lon: r.location.lon, timezone: r.location.tz_id, utcOffsetSeconds: offset, elevation: null },
    current: {
      epoch: c.last_updated_epoch,
      temperature: n(c.temp_c),
      apparentTemperature: n(c.feelslike_c),
      humidity: n(c.humidity),
      windSpeed: n(c.wind_kph),
      windDirection: n(c.wind_degree),
      windGusts: n(c.gust_kph),
      precipitation: n(c.precip_mm),
      weatherCode: wmo(c.condition?.code),
      cloudCover: n(c.cloud),
      visibility: c.vis_km == null ? null : c.vis_km * 1000,
      uvIndex: n(c.uv),
      isDay: c.is_day === 1,
    },
    hourly: hours,
    daily: r.forecast.forecastday.map((d) => ({
      date: d.date,
      epoch: Math.round(Date.parse(`${d.date}T00:00:00Z`) / 1000 - offset),
      weatherCode: wmo(d.day.condition?.code),
      tempMax: n(d.day.maxtemp_c),
      tempMin: n(d.day.mintemp_c),
      apparentMax: null,
      apparentMin: null,
      precipitationSum: n(d.day.totalprecip_mm),
      precipitationProbabilityMax: n(d.day.daily_chance_of_rain),
      windSpeedMax: n(d.day.maxwind_kph),
      windGustsMax: null,
      windDirectionDominant: null,
      uvIndexMax: n(d.day.uv),
      sunrise: parseClock(d.date, d.astro.sunrise, offset),
      sunset: parseClock(d.date, d.astro.sunset, offset),
    })),
    airQuality:
      pm10 != null || pm25 != null
        ? { epoch: c.last_updated_epoch, usAqi: usAqiFromConcentrations(pm25, pm10), europeanAqi: null, pm10, pm25, dust: null, aerosolOpticalDepth: null }
        : null,
    marineAvailable: false,
    meta: {
      provider: "weatherapi",
      airQualityProvider: pm10 != null || pm25 != null ? "weatherapi" : null,
      marineProvider: null,
      fetchedAt,
      warnings: ["dust-unavailable"],
      attribution: [{ name: "WeatherAPI.com", url: "https://www.weatherapi.com/" }],
    },
  };
}

export function createWeatherApiProvider(apiKey?: string): WeatherProvider {
  return {
    id: "weatherapi",
    isConfigured: () => Boolean(apiKey),
    async getForecast(req) {
      if (!apiKey) throw new ProviderError("weatherapi", "WEATHERAPI_KEY is not set");
      const url = new URL("https://api.weatherapi.com/v1/forecast.json");
      url.searchParams.set("key", apiKey);
      url.searchParams.set("q", `${req.lat.toFixed(4)},${req.lon.toFixed(4)}`);
      url.searchParams.set("days", String(Math.min(14, req.days)));
      url.searchParams.set("aqi", "yes");
      url.searchParams.set("alerts", "no");
      const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
      if (!res.ok) throw new ProviderError("weatherapi", `HTTP ${res.status}`, res.status);
      return mapWeatherApi((await res.json()) as WeatherApiResponse, Date.now());
    },
  };
}
