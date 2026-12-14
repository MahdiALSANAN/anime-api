import type { Forecast, WeatherHour } from "@/lib/weather/types";

/**
 * Synthetic forecast builder for unit tests ONLY (never used by the app).
 * Starts at local midnight of 2026-12-14 in UTC+3.
 */
export const T0 = Date.UTC(2026, 11, 13, 21, 0, 0) / 1000; // 2026-12-14 00:00 local (UTC+3)

export function hour(i: number, over: Partial<WeatherHour> = {}): WeatherHour {
  return {
    epoch: T0 + i * 3600,
    temperature: 22,
    apparentTemperature: 22,
    humidity: 45,
    precipitationProbability: 0,
    precipitation: 0,
    weatherCode: 0,
    cloudCover: 10,
    visibility: 20000,
    windSpeed: 10,
    windDirection: 0,
    windGusts: 18,
    uvIndex: 2,
    isDay: ((i % 24) >= 6 && (i % 24) < 17),
    dust: 20,
    pm10: 30,
    pm25: 8,
    usAqi: 35,
    waveHeight: 0.4,
    ...over,
  };
}

export function makeForecast(hours: (i: number) => Partial<WeatherHour> = () => ({}), n = 72, nowIndex = 10): Forecast {
  const hourly = Array.from({ length: n }, (_, i) => hour(i, hours(i)));
  const h = hourly[nowIndex];
  return {
    location: { lat: 26.56, lon: 50.01, timezone: "Asia/Riyadh", utcOffsetSeconds: 10800, elevation: 5 },
    current: {
      epoch: h.epoch + 600,
      temperature: h.temperature,
      apparentTemperature: h.apparentTemperature,
      humidity: h.humidity,
      windSpeed: h.windSpeed,
      windDirection: h.windDirection,
      windGusts: h.windGusts,
      precipitation: 0,
      weatherCode: h.weatherCode,
      cloudCover: h.cloudCover,
      visibility: h.visibility,
      uvIndex: h.uvIndex,
      isDay: h.isDay,
    },
    hourly,
    daily: [],
    airQuality: null,
    marineAvailable: true,
    meta: { provider: "test", airQualityProvider: null, marineProvider: null, fetchedAt: 0, warnings: [], attribution: [] },
  };
}
