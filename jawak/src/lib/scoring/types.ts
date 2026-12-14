/** Factors the scoring engine can evaluate. Derived factors look ahead in the forecast. */
export type FactorKey =
  | "temperature"
  | "apparentTemperature"
  | "humidity"
  | "windSpeed"
  | "windGusts"
  | "precipitationProbability"
  | "uvIndex"
  | "usAqi"
  | "dust"
  | "visibility"
  | "waveHeight"
  /** lowest temperature over the next night (camping) */
  | "nightTemperature"
  /** highest apparent temperature over the next 12h */
  | "maxApparentNext12h"
  /** max precipitation probability over the next 24h */
  | "rainChanceNext24h"
  /** max precipitation probability over the next 48h (car wash) */
  | "rainChanceNext48h"
  /** precipitation sum over the next 48h, mm */
  | "rainAmountNext48h"
  /** max dust over the next 48h, µg/m³ */
  | "dustNext48h"
  /** max wind over the next 24h, km/h */
  | "windMaxNext24h"
  /** max gusts over the next 12h, km/h */
  | "gustsNext12h";

export type Conditions = Partial<Record<FactorKey, number | null>> & {
  weatherCodes: number[];
  isDay: boolean | null;
};

/** Piecewise-linear curve: [[x, score0to100], ...] sorted by x. Clamped outside the range. */
export type Curve = [number, number][];

export interface FactorRule {
  factor: FactorKey;
  weight: number;
  curve: Curve;
  /** If true and the value is missing, the factor is skipped (weights renormalised). */
  optional?: boolean;
}

export interface CodeCap {
  codes: number[];
  cap: number;
  reasonAr: string;
}

export interface ActivityRule {
  id: ActivityId;
  nameAr: string;
  nameEn: string;
  /** lucide icon name */
  icon: string;
  descriptionAr: string;
  factors: FactorRule[];
  codeCaps: CodeCap[];
  /** "day": prefers daylight (−15 at night), "night": prefers night, "any": no preference */
  daylight: "day" | "night" | "any";
  /** Minimum hours for a useful window in BEST TIME TO GO. */
  minWindowHours: number;
  /** Max hours shown for a window. */
  maxWindowHours: number;
  /** Activity looks ahead (car wash/camping): explain the period evaluated. */
  horizonNoteAr?: string;
  /** Apply weather-code caps to the next 24h instead of the next ~3h. */
  capsLookAhead?: boolean;
}

export type ActivityId =
  | "general"
  | "walking"
  | "beach"
  | "camping"
  | "bbq"
  | "car_wash"
  | "cycling"
  | "outdoor_seating"
  | "family_outing";

export interface FactorResult {
  factor: FactorKey;
  value: number | null;
  score: number | null;
  weight: number;
}

export interface Reason {
  tone: "positive" | "negative" | "neutral";
  textAr: string;
}

export type ScoreLevel = "excellent" | "good" | "fair" | "poor" | "bad";

export interface ActivityScore {
  activity: ActivityId;
  score: number;
  level: ScoreLevel;
  labelAr: string;
  reasons: Reason[];
  factors: FactorResult[];
  /** Share of factor weight that had real data (0..1). Low coverage = less reliable. */
  dataCoverage: number;
}
