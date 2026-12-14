import { describe, expect, it } from "vitest";
import { mapGooglePlace } from "@/lib/places/providers/google";
import { buildOverpassQuery, mapOsmElement } from "@/lib/places/providers/osm";
import { buildOpenMeteoUrls, mapForecast } from "@/lib/weather/providers/open-meteo";

// Response SHAPES follow the providers' documented formats; values are test inputs only.
const T = 1797800400; // arbitrary unix time on an hour boundary
const om = {
  latitude: 26.56,
  longitude: 50.01,
  utc_offset_seconds: 10800,
  timezone: "Asia/Riyadh",
  elevation: 4,
  current: { time: T + 900, temperature_2m: 24.1, apparent_temperature: 25, relative_humidity_2m: 60, is_day: 1, precipitation: 0, weather_code: 2, cloud_cover: 40, wind_speed_10m: 14, wind_direction_10m: 320, wind_gusts_10m: 25 },
  hourly: {
    time: [T, T + 3600],
    temperature_2m: [24, 25],
    apparent_temperature: [25, 26],
    relative_humidity_2m: [60, 55],
    precipitation_probability: [0, null],
    precipitation: [0, 0],
    weather_code: [2, 3],
    cloud_cover: [40, 60],
    visibility: [24000, 20000],
    wind_speed_10m: [14, 16],
    wind_direction_10m: [320, 330],
    wind_gusts_10m: [25, 28],
    uv_index: [4.5, 5],
    is_day: [1, 1],
  },
  daily: { time: [T - 36000], temperature_2m_max: [27], temperature_2m_min: [17], sunrise: [T - 15000], sunset: [T + 24000] },
};

describe("Open-Meteo mapping", () => {
  it("maps current, hourly and daily data and keeps missing values as null", () => {
    const f = mapForecast(om, { current: { time: T, us_aqi: 61, dust: 42 }, hourly: { time: [T + 3600], dust: [50], us_aqi: [70] } }, { hourly: { time: [T], wave_height: [0.6] } }, 1, []);
    expect(f.current.temperature).toBe(24.1);
    expect(f.current.visibility).toBe(24000); // taken from the hour containing "current"
    expect(f.current.uvIndex).toBe(4.5);
    expect(f.hourly[1].precipitationProbability).toBeNull();
    expect(f.hourly[0].dust).toBeNull(); // no AQ sample for that hour → null, not 0
    expect(f.hourly[1].dust).toBe(50);
    expect(f.hourly[0].waveHeight).toBe(0.6);
    expect(f.marineAvailable).toBe(true);
    expect(f.airQuality?.usAqi).toBe(61);
    expect(f.daily[0].date).toBe(new Date((T - 36000 + 10800) * 1000).toISOString().slice(0, 10));
    expect(f.daily[0].precipitationSum).toBeNull();
  });

  it("rejects an incomplete response instead of inventing data", () => {
    expect(() => mapForecast({ ...om, hourly: undefined }, null, null, 1, [])).toThrow();
  });

  it("uses the commercial hosts and key only when a key is configured", () => {
    const free = buildOpenMeteoUrls({ lat: 26.5, lon: 50, days: 7, marine: true });
    expect(free.forecast).toMatch(/^https:\/\/api\.open-meteo\.com/);
    expect(free.forecast).not.toContain("apikey");
    const paid = buildOpenMeteoUrls({ lat: 26.5, lon: 50, days: 7, marine: true }, "KEY");
    expect(paid.forecast).toMatch(/^https:\/\/customer-api\.open-meteo\.com/);
    expect(paid.airQuality).toContain("apikey=KEY");
  });
});

describe("places mapping", () => {
  it("maps a Google place and never invents optional fields", () => {
    const p = mapGooglePlace({ id: "ChIJabc1234567", displayName: { text: "مقهى" }, location: { latitude: 26.5, longitude: 50 } }, "cafes")!;
    expect(p.id).toBe("g:ChIJabc1234567");
    expect(p.rating).toBeUndefined();
    expect(p.openNow).toBeUndefined();
    expect(p.outdoorSeating).toBeUndefined();
    expect(mapGooglePlace({ id: "x" })).toBeNull();
  });

  it("maps OSM elements (Arabic name first) and skips unnamed ones", () => {
    const p = mapOsmElement({ type: "node", id: 5, lat: 26.5, lon: 50, tags: { name: "Park", "name:ar": "منتزه", amenity: "park" } }, "parks")!;
    expect(p.id).toBe("osm:node/5");
    expect(p.name).toBe("منتزه");
    expect(mapOsmElement({ type: "node", id: 6, lat: 1, lon: 1, tags: {} })).toBeNull();
  });

  it("caps Overpass radius at 50 km", () => {
    expect(buildOverpassQuery(['["leisure"="park"]'], 26.5, 50, 100, 10)).toContain("around:50000");
  });
});
