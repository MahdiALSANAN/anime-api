/**
 * WMO weather interpretation codes (used by Open-Meteo) → Arabic descriptions.
 * https://open-meteo.com/en/docs (section "WMO Weather interpretation codes")
 */
export type WeatherIconKey =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "storm"
  | "unknown";

const CODES: Record<number, { ar: string; en: string; icon: WeatherIconKey }> = {
  0: { ar: "صحو", en: "Clear sky", icon: "clear" },
  1: { ar: "صحو غالباً", en: "Mainly clear", icon: "clear" },
  2: { ar: "غائم جزئياً", en: "Partly cloudy", icon: "partly" },
  3: { ar: "غائم", en: "Overcast", icon: "cloudy" },
  45: { ar: "ضباب", en: "Fog", icon: "fog" },
  48: { ar: "ضباب متجمد", en: "Depositing rime fog", icon: "fog" },
  51: { ar: "رذاذ خفيف", en: "Light drizzle", icon: "drizzle" },
  53: { ar: "رذاذ", en: "Moderate drizzle", icon: "drizzle" },
  55: { ar: "رذاذ كثيف", en: "Dense drizzle", icon: "drizzle" },
  56: { ar: "رذاذ متجمد", en: "Freezing drizzle", icon: "drizzle" },
  57: { ar: "رذاذ متجمد كثيف", en: "Dense freezing drizzle", icon: "drizzle" },
  61: { ar: "مطر خفيف", en: "Slight rain", icon: "rain" },
  63: { ar: "مطر متوسط", en: "Moderate rain", icon: "rain" },
  65: { ar: "مطر غزير", en: "Heavy rain", icon: "rain" },
  66: { ar: "مطر متجمد", en: "Freezing rain", icon: "rain" },
  67: { ar: "مطر متجمد غزير", en: "Heavy freezing rain", icon: "rain" },
  71: { ar: "ثلوج خفيفة", en: "Slight snow", icon: "snow" },
  73: { ar: "ثلوج", en: "Moderate snow", icon: "snow" },
  75: { ar: "ثلوج كثيفة", en: "Heavy snow", icon: "snow" },
  77: { ar: "حبيبات ثلجية", en: "Snow grains", icon: "snow" },
  80: { ar: "زخات مطر خفيفة", en: "Slight rain showers", icon: "rain" },
  81: { ar: "زخات مطر", en: "Moderate rain showers", icon: "rain" },
  82: { ar: "زخات مطر غزيرة", en: "Violent rain showers", icon: "rain" },
  85: { ar: "زخات ثلجية", en: "Snow showers", icon: "snow" },
  86: { ar: "زخات ثلجية كثيفة", en: "Heavy snow showers", icon: "snow" },
  95: { ar: "عاصفة رعدية", en: "Thunderstorm", icon: "storm" },
  96: { ar: "عاصفة رعدية مع برد", en: "Thunderstorm with hail", icon: "storm" },
  99: { ar: "عاصفة رعدية قوية مع برد", en: "Thunderstorm with heavy hail", icon: "storm" },
};

export function describeWeatherCode(code: number | null | undefined) {
  if (code == null) return { ar: "غير متوفر", en: "Unavailable", icon: "unknown" as WeatherIconKey };
  return CODES[code] ?? { ar: "غير معروف", en: "Unknown", icon: "unknown" as WeatherIconKey };
}

export const THUNDER_CODES = new Set([95, 96, 99]);
export const HEAVY_RAIN_CODES = new Set([65, 67, 82]);
export const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
export const FOG_CODES = new Set([45, 48]);

const DIRECTIONS_AR = ["شمالية", "شمالية شرقية", "شرقية", "جنوبية شرقية", "جنوبية", "جنوبية غربية", "غربية", "شمالية غربية"];

/** Meteorological convention: direction the wind blows FROM. */
export function windDirectionAr(deg: number | null | undefined): string {
  if (deg == null) return "—";
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return DIRECTIONS_AR[idx];
}

export function uvLevelAr(uv: number | null | undefined): string {
  if (uv == null) return "غير متوفر";
  if (uv < 3) return "منخفض";
  if (uv < 6) return "متوسط";
  if (uv < 8) return "مرتفع";
  if (uv < 11) return "مرتفع جداً";
  return "شديد";
}

/** US AQI categories (EPA). */
export function aqiLevelAr(aqi: number | null | undefined): { label: string; tone: "good" | "ok" | "warn" | "bad" | "none" } {
  if (aqi == null) return { label: "غير متوفر", tone: "none" };
  if (aqi <= 50) return { label: "جيدة", tone: "good" };
  if (aqi <= 100) return { label: "مقبولة", tone: "ok" };
  if (aqi <= 150) return { label: "غير صحية للفئات الحساسة", tone: "warn" };
  if (aqi <= 200) return { label: "غير صحية", tone: "bad" };
  if (aqi <= 300) return { label: "غير صحية جداً", tone: "bad" };
  return { label: "خطرة", tone: "bad" };
}

/** Dust surface concentration (µg/m³) — descriptive bands used for guidance only. */
export function dustLevelAr(dust: number | null | undefined): string {
  if (dust == null) return "غير متوفر";
  if (dust < 50) return "منخفض";
  if (dust < 150) return "متوسط";
  if (dust < 400) return "مرتفع";
  return "مرتفع جداً";
}
