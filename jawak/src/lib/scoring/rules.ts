import type { ActivityRule, CodeCap, Curve } from "./types";

/**
 * Default JAWAK OUTDOOR SCORE rules.
 * These are editable: admins can override any activity from the dashboard
 * (stored in Supabase `activity_rules`, validated with zod in ./schema.ts).
 * Curves map a measured value to a 0–100 sub-score; weights differ per activity.
 * Units: °C, %, km/h, metres, µg/m³, US AQI.
 */

// ---- shared curves
const RAIN_CHANCE: Curve = [[0, 100], [20, 90], [40, 60], [60, 30], [80, 10], [100, 0]];
const AQI: Curve = [[0, 100], [50, 100], [100, 75], [150, 40], [200, 15], [300, 0]];
const DUST: Curve = [[0, 100], [50, 95], [150, 65], [300, 30], [600, 5], [1000, 0]];
const VISIBILITY: Curve = [[500, 0], [2000, 30], [5000, 70], [10000, 100]];
const UV_DAY: Curve = [[0, 100], [3, 100], [6, 75], [8, 45], [11, 15], [13, 5]];
const HUMIDITY: Curve = [[0, 95], [30, 100], [55, 95], [70, 70], [80, 45], [90, 20], [100, 10]];

const STORM_CAP: CodeCap = { codes: [95, 96, 99], cap: 15, reasonAr: "عواصف رعدية متوقعة" };
const HEAVY_RAIN_CAP: CodeCap = { codes: [65, 67, 82], cap: 25, reasonAr: "أمطار غزيرة" };
const RAIN_CAP: CodeCap = { codes: [61, 63, 66, 80, 81], cap: 45, reasonAr: "هطول أمطار" };
const FOG_CAP: CodeCap = { codes: [45, 48], cap: 55, reasonAr: "ضباب يحد من الرؤية" };

export const DEFAULT_RULES: ActivityRule[] = [
  {
    id: "general",
    nameAr: "الأنشطة الخارجية عموماً",
    nameEn: "Outdoors (general)",
    icon: "Sun",
    descriptionAr: "مؤشر عام لمدى ملاءمة الجو للخروج والأنشطة الخارجية الخفيفة.",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[2, 10], [10, 50], [17, 90], [21, 100], [27, 100], [31, 75], [35, 45], [39, 20], [44, 0]] },
      { factor: "humidity", weight: 1.2, curve: HUMIDITY },
      { factor: "windSpeed", weight: 1.2, curve: [[0, 100], [20, 95], [30, 70], [40, 40], [55, 10]] },
      { factor: "precipitationProbability", weight: 2, curve: RAIN_CHANCE },
      { factor: "uvIndex", weight: 1, curve: UV_DAY },
      { factor: "usAqi", weight: 1.2, curve: AQI, optional: true },
      { factor: "dust", weight: 1, curve: DUST, optional: true },
      { factor: "visibility", weight: 0.6, curve: VISIBILITY, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP, FOG_CAP],
    daylight: "any",
    minWindowHours: 2,
    maxWindowHours: 4,
  },
  {
    id: "walking",
    nameAr: "المشي",
    nameEn: "Walking",
    icon: "Footprints",
    descriptionAr: "المشي في الممشى أو الكورنيش أو الحدائق.",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[5, 20], [12, 60], [18, 95], [26, 100], [30, 75], [34, 45], [38, 15], [42, 0]] },
      { factor: "humidity", weight: 1.5, curve: HUMIDITY },
      { factor: "uvIndex", weight: 1.5, curve: UV_DAY },
      { factor: "windSpeed", weight: 1, curve: [[0, 100], [20, 95], [30, 70], [45, 30], [60, 0]] },
      { factor: "precipitationProbability", weight: 2, curve: RAIN_CHANCE },
      { factor: "usAqi", weight: 1.5, curve: AQI, optional: true },
      { factor: "dust", weight: 1, curve: DUST, optional: true },
      { factor: "visibility", weight: 0.5, curve: VISIBILITY, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP],
    daylight: "any",
    minWindowHours: 1,
    maxWindowHours: 3,
  },
  {
    id: "beach",
    nameAr: "البحر والشاطئ",
    nameEn: "Beach",
    icon: "Waves",
    descriptionAr: "زيارة الشاطئ أو الكورنيش. لا يعني صلاحية السباحة — راجع إرشادات الجهات المحلية.",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[15, 10], [20, 50], [24, 85], [28, 100], [33, 85], [37, 50], [41, 15], [45, 0]] },
      { factor: "windSpeed", weight: 2, curve: [[0, 100], [15, 100], [25, 75], [35, 40], [50, 10]] },
      { factor: "windGusts", weight: 1, curve: [[0, 100], [30, 95], [45, 60], [60, 25], [75, 0]] },
      { factor: "waveHeight", weight: 2, curve: [[0, 100], [0.5, 100], [1, 75], [1.5, 45], [2.5, 10], [3.5, 0]], optional: true },
      { factor: "precipitationProbability", weight: 1.5, curve: RAIN_CHANCE },
      { factor: "uvIndex", weight: 1.5, curve: [[0, 100], [5, 90], [8, 55], [11, 25], [13, 10]] },
      { factor: "usAqi", weight: 0.5, curve: AQI, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP, FOG_CAP],
    daylight: "day",
    minWindowHours: 2,
    maxWindowHours: 4,
  },
  {
    id: "camping",
    nameAr: "التخييم والكشتة",
    nameEn: "Camping",
    icon: "Tent",
    descriptionAr: "التخييم أو الكشتة البرية لليلة. يعتمد على الرياح والحرارة الليلية والأمطار والغبار.",
    factors: [
      { factor: "windSpeed", weight: 2.5, curve: [[0, 100], [15, 95], [25, 70], [35, 35], [50, 5]] },
      { factor: "gustsNext12h", weight: 2, curve: [[0, 100], [30, 90], [45, 55], [60, 20], [75, 0]] },
      { factor: "nightTemperature", weight: 2.5, curve: [[0, 15], [6, 50], [10, 80], [14, 100], [24, 100], [28, 75], [32, 35], [35, 10]] },
      { factor: "rainChanceNext24h", weight: 2.5, curve: [[0, 100], [15, 85], [30, 55], [50, 25], [80, 0]] },
      { factor: "maxApparentNext12h", weight: 1, curve: [[20, 100], [30, 90], [36, 55], [42, 15], [46, 0]] },
      { factor: "dustNext48h", weight: 1.5, curve: DUST, optional: true },
      { factor: "visibility", weight: 1, curve: VISIBILITY, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP],
    daylight: "any",
    minWindowHours: 3,
    maxWindowHours: 4,
    capsLookAhead: true,
    horizonNoteAr: "يقيّم الليلة القادمة: الحرارة الدنيا وهبات الرياح خلال 12 ساعة وفرص المطر خلال 24 ساعة.",
  },
  {
    id: "bbq",
    nameAr: "الشواء",
    nameEn: "BBQ",
    icon: "Flame",
    descriptionAr: "الشواء في الحدائق أو البر. الرياح والأمطار أهم العوامل.",
    factors: [
      { factor: "windSpeed", weight: 2.5, curve: [[0, 100], [15, 95], [25, 65], [35, 30], [45, 5]] },
      { factor: "windGusts", weight: 1.5, curve: [[0, 100], [25, 95], [40, 60], [55, 20], [70, 0]] },
      { factor: "precipitationProbability", weight: 2.5, curve: RAIN_CHANCE },
      { factor: "apparentTemperature", weight: 2, curve: [[5, 30], [12, 75], [18, 100], [30, 100], [35, 65], [40, 30], [44, 5]] },
      { factor: "dust", weight: 1, curve: DUST, optional: true },
      { factor: "usAqi", weight: 0.5, curve: AQI, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP],
    daylight: "any",
    minWindowHours: 2,
    maxWindowHours: 4,
  },
  {
    id: "car_wash",
    nameAr: "غسيل السيارة",
    nameEn: "Car wash",
    icon: "Car",
    descriptionAr: "هل يستحق غسيل السيارة الآن؟ يعتمد على الأمطار والغبار المتوقعين خلال اليومين القادمين.",
    factors: [
      { factor: "rainChanceNext48h", weight: 3, curve: [[0, 100], [15, 90], [30, 60], [50, 30], [70, 10], [100, 0]] },
      { factor: "rainAmountNext48h", weight: 2, curve: [[0, 100], [0.5, 70], [2, 35], [5, 10], [10, 0]] },
      { factor: "dustNext48h", weight: 2.5, curve: [[0, 100], [50, 95], [150, 60], [300, 25], [600, 0]], optional: true },
      { factor: "windMaxNext24h", weight: 1.5, curve: [[0, 100], [20, 95], [35, 60], [50, 25], [65, 0]] },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP],
    daylight: "day",
    minWindowHours: 1,
    maxWindowHours: 3,
    capsLookAhead: true,
    horizonNoteAr: "يقيّم الـ48 ساعة التالية للوقت المحدد (أمطار وغبار ورياح).",
  },
  {
    id: "cycling",
    nameAr: "ركوب الدراجات",
    nameEn: "Cycling",
    icon: "Bike",
    descriptionAr: "ركوب الدراجات في المسارات المخصصة.",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[5, 20], [12, 60], [17, 95], [25, 100], [29, 70], [33, 40], [37, 15], [41, 0]] },
      { factor: "windSpeed", weight: 2.2, curve: [[0, 100], [12, 100], [20, 80], [30, 45], [40, 15], [50, 0]] },
      { factor: "windGusts", weight: 1, curve: [[0, 100], [25, 95], [40, 55], [55, 15]] },
      { factor: "humidity", weight: 1.2, curve: HUMIDITY },
      { factor: "uvIndex", weight: 1.2, curve: UV_DAY },
      { factor: "precipitationProbability", weight: 2, curve: RAIN_CHANCE },
      { factor: "usAqi", weight: 1.5, curve: AQI, optional: true },
      { factor: "dust", weight: 1, curve: DUST, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP, FOG_CAP],
    daylight: "any",
    minWindowHours: 1,
    maxWindowHours: 3,
  },
  {
    id: "outdoor_seating",
    nameAr: "الجلسات الخارجية",
    nameEn: "Outdoor seating",
    icon: "Coffee",
    descriptionAr: "الجلوس في الجلسات الخارجية للكافيهات والمطاعم (للأماكن التي توفرها فعلاً).",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[8, 30], [14, 75], [18, 100], [28, 100], [32, 70], [36, 35], [40, 10], [44, 0]] },
      { factor: "humidity", weight: 2, curve: HUMIDITY },
      { factor: "windSpeed", weight: 1.5, curve: [[0, 100], [20, 90], [30, 60], [45, 20], [55, 0]] },
      { factor: "precipitationProbability", weight: 2, curve: RAIN_CHANCE },
      { factor: "dust", weight: 1, curve: DUST, optional: true },
      { factor: "usAqi", weight: 1, curve: AQI, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP],
    daylight: "any",
    minWindowHours: 2,
    maxWindowHours: 4,
  },
  {
    id: "family_outing",
    nameAr: "نزهة عائلية خارجية",
    nameEn: "Family outing",
    icon: "Users",
    descriptionAr: "نزهة عائلية في الحدائق والمنتزهات مع الأطفال — الحرارة والأشعة فوق البنفسجية وجودة الهواء أهم.",
    factors: [
      { factor: "apparentTemperature", weight: 3, curve: [[8, 25], [14, 70], [18, 100], [27, 100], [31, 65], [35, 30], [39, 5]] },
      { factor: "uvIndex", weight: 2, curve: [[0, 100], [3, 100], [5, 75], [7, 45], [9, 20], [11, 5]] },
      { factor: "humidity", weight: 1.2, curve: HUMIDITY },
      { factor: "windSpeed", weight: 1.2, curve: [[0, 100], [20, 90], [30, 60], [40, 25]] },
      { factor: "precipitationProbability", weight: 2, curve: RAIN_CHANCE },
      { factor: "usAqi", weight: 2, curve: AQI, optional: true },
      { factor: "dust", weight: 1.5, curve: DUST, optional: true },
    ],
    codeCaps: [STORM_CAP, HEAVY_RAIN_CAP, RAIN_CAP, FOG_CAP],
    daylight: "any",
    minWindowHours: 2,
    maxWindowHours: 4,
  },
];

export const ACTIVITY_IDS = DEFAULT_RULES.map((r) => r.id);

export function getDefaultRule(id: string): ActivityRule | undefined {
  return DEFAULT_RULES.find((r) => r.id === id);
}
