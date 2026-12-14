/**
 * Provider-independent weather model. Every provider maps its response to this shape,
 * so the UI and the scoring engine never depend on a specific vendor.
 * Units: °C, %, km/h, mm, metres (visibility), µg/m³, metres (waves).
 * Missing values are `null` — never invented.
 */

export interface WeatherHour {
  /** Unix seconds (UTC). */
  epoch: number;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  precipitationProbability: number | null;
  precipitation: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  visibility: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  uvIndex: number | null;
  isDay: boolean | null;
  // merged from the air-quality provider (optional)
  dust: number | null;
  pm10: number | null;
  pm25: number | null;
  usAqi: number | null;
  // merged from the marine provider (optional)
  waveHeight: number | null;
}

export interface WeatherDay {
  /** Local date YYYY-MM-DD. */
  date: string;
  /** Unix seconds of local midnight. */
  epoch: number;
  weatherCode: number | null;
  tempMax: number | null;
  tempMin: number | null;
  apparentMax: number | null;
  apparentMin: number | null;
  precipitationSum: number | null;
  precipitationProbabilityMax: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  windDirectionDominant: number | null;
  uvIndexMax: number | null;
  sunrise: number | null;
  sunset: number | null;
}

export interface WeatherCurrent {
  epoch: number;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  precipitation: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  visibility: number | null;
  uvIndex: number | null;
  isDay: boolean | null;
}

export interface AirQualityNow {
  epoch: number;
  usAqi: number | null;
  europeanAqi: number | null;
  pm10: number | null;
  pm25: number | null;
  dust: number | null;
  aerosolOpticalDepth: number | null;
}

export interface Forecast {
  location: {
    lat: number;
    lon: number;
    timezone: string;
    utcOffsetSeconds: number;
    elevation: number | null;
  };
  current: WeatherCurrent;
  hourly: WeatherHour[];
  daily: WeatherDay[];
  airQuality: AirQualityNow | null;
  marineAvailable: boolean;
  meta: {
    provider: string;
    airQualityProvider: string | null;
    marineProvider: string | null;
    /** When JAWAK fetched the data from the provider (ms epoch). */
    fetchedAt: number;
    /** Non-fatal issues, e.g. "air quality unavailable". */
    warnings: string[];
    attribution: { name: string; url: string }[];
  };
}

export interface ForecastRequest {
  lat: number;
  lon: number;
  days: number;
  /** Request marine (waves) data — only meaningful near the coast. */
  marine: boolean;
}

export interface WeatherProvider {
  id: string;
  isConfigured(): boolean;
  getForecast(req: ForecastRequest): Promise<Forecast>;
}

export class ProviderError extends Error {
  constructor(
    public provider: string,
    message: string,
    public status?: number,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "ProviderError";
  }
}
