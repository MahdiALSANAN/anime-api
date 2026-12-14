import { usAqiFromConcentrations } from "@/lib/weather/aqi";
import type { Forecast, WeatherHour } from "@/lib/weather/types";
import type {
  ActivityRule,
  ActivityScore,
  Conditions,
  Curve,
  FactorKey,
  FactorResult,
  Reason,
  ScoreLevel,
} from "./types";

// ---------------------------------------------------------------- helpers

export function localHour(epoch: number, utcOffsetSeconds: number): number {
  return new Date((epoch + utcOffsetSeconds) * 1000).getUTCHours();
}

export function evalCurve(curve: Curve, x: number): number {
  if (!curve.length) return 0;
  if (x <= curve[0][0]) return curve[0][1];
  const last = curve[curve.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    const [x0, y0] = curve[i - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return last[1];
}

/** x positions where the curve reaches its maximum (used to tell "too high" from "too low"). */
function curvePeak(curve: Curve): number {
  const max = Math.max(...curve.map((p) => p[1]));
  const xs = curve.filter((p) => p[1] === max).map((p) => p[0]);
  return (Math.min(...xs) + Math.max(...xs)) / 2;
}

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

function maxOf(hours: WeatherHour[], pick: (h: WeatherHour) => number | null): number | null {
  const vals = hours.map(pick).filter(finite);
  return vals.length ? Math.max(...vals) : null;
}
function minOf(hours: WeatherHour[], pick: (h: WeatherHour) => number | null): number | null {
  const vals = hours.map(pick).filter(finite);
  return vals.length ? Math.min(...vals) : null;
}
function sumOf(hours: WeatherHour[], pick: (h: WeatherHour) => number | null): number | null {
  const vals = hours.map(pick).filter(finite);
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
}

/** Index of the hourly slot that contains `nowEpoch`. */
export function currentHourIndex(f: Forecast, nowEpoch: number): number {
  let idx = 0;
  for (let i = 0; i < f.hourly.length; i++) {
    if (f.hourly[i].epoch <= nowEpoch) idx = i;
    else break;
  }
  return idx;
}

/**
 * Build the factor values for hourly slot `i`. When `useCurrent` is set, the
 * provider's "current" observation-based values override the hourly forecast.
 */
export function conditionsAt(f: Forecast, i: number, useCurrent = false): Conditions & { lookAheadCodes: number[] } {
  const h = f.hourly[i];
  const next = (n: number) => f.hourly.slice(i, i + n);
  const offset = f.location.utcOffsetSeconds;
  const c = useCurrent ? f.current : null;
  const aq = useCurrent ? f.airQuality : null;

  // "Night" = local 20:00–06:00 within the next 24h (for camping).
  const nightHours = next(24).filter((x) => {
    const hr = localHour(x.epoch, offset);
    return hr >= 20 || hr <= 6;
  });

  const usAqi = aq?.usAqi ?? h.usAqi ?? usAqiFromConcentrations(aq?.pm25 ?? h.pm25, aq?.pm10 ?? h.pm10);

  const codesNow = next(3)
    .map((x) => x.weatherCode)
    .filter(finite);
  if (c?.weatherCode != null) codesNow.unshift(c.weatherCode);

  return {
    temperature: c?.temperature ?? h.temperature,
    apparentTemperature: c?.apparentTemperature ?? h.apparentTemperature,
    humidity: c?.humidity ?? h.humidity,
    windSpeed: c?.windSpeed ?? h.windSpeed,
    windGusts: c?.windGusts ?? h.windGusts,
    precipitationProbability: h.precipitationProbability,
    uvIndex: c?.uvIndex ?? h.uvIndex,
    usAqi,
    dust: aq?.dust ?? h.dust,
    visibility: c?.visibility ?? h.visibility,
    waveHeight: h.waveHeight,
    nightTemperature: minOf(nightHours, (x) => x.temperature),
    maxApparentNext12h: maxOf(next(12), (x) => x.apparentTemperature),
    rainChanceNext24h: maxOf(next(24), (x) => x.precipitationProbability),
    rainChanceNext48h: maxOf(next(48), (x) => x.precipitationProbability),
    rainAmountNext48h: sumOf(next(48), (x) => x.precipitation),
    dustNext48h: maxOf(next(48), (x) => x.dust),
    windMaxNext24h: maxOf(next(24), (x) => x.windSpeed),
    gustsNext12h: maxOf(next(12), (x) => x.windGusts),
    weatherCodes: codesNow,
    lookAheadCodes: next(24)
      .map((x) => x.weatherCode)
      .filter(finite),
    isDay: c?.isDay ?? h.isDay,
  };
}

// ---------------------------------------------------------------- reasons

const fmt = (v: number, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toString();

function describe(factor: FactorKey, value: number, score: number, high: boolean): Reason | null {
  const pos = score >= 75;
  const neg = score <= 45;
  if (!pos && !neg) return null;
  const tone = pos ? "positive" : "negative";
  const t = (textAr: string): Reason => ({ tone, textAr });
  switch (factor) {
    case "temperature":
    case "apparentTemperature": {
      const label = factor === "apparentTemperature" ? "الحرارة المحسوسة" : "الحرارة";
      if (pos) return t(`${label} معتدلة (${fmt(value)}°)`);
      return t(high ? `${label} مرتفعة (${fmt(value)}°)` : `برودة ملحوظة (${fmt(value)}°)`);
    }
    case "maxApparentNext12h":
      return pos ? t(`حرارة النهار محتملة (${fmt(value)}°)`) : t(`حرارة نهارية مرتفعة تصل إلى ${fmt(value)}°`);
    case "nightTemperature":
      if (pos) return t(`حرارة ليلية مريحة (${fmt(value)}°)`);
      return t(high ? `ليل حار (${fmt(value)}°)` : `انخفاض الحرارة ليلاً إلى ${fmt(value)}°`);
    case "humidity":
      if (pos) return t(`رطوبة مريحة (${fmt(value)}%)`);
      return t(high ? `رطوبة مرتفعة (${fmt(value)}%)` : `جفاف شديد (${fmt(value)}%)`);
    case "windSpeed":
      return pos ? t(`رياح خفيفة (${fmt(value)} كم/س)`) : t(`رياح قوية (${fmt(value)} كم/س)`);
    case "windGusts":
    case "gustsNext12h":
      return pos ? t("هبات الرياح محدودة") : t(`هبات رياح تصل إلى ${fmt(value)} كم/س`);
    case "windMaxNext24h":
      return pos ? t("رياح هادئة خلال اليوم") : t(`رياح نشطة متوقعة (${fmt(value)} كم/س) قد تثير الغبار`);
    case "precipitationProbability":
      return pos ? t(`فرصة الأمطار منخفضة (${fmt(value)}%)`) : t(`احتمال أمطار (${fmt(value)}%)`);
    case "rainChanceNext24h":
      return pos ? t("لا أمطار متوقعة خلال 24 ساعة") : t(`احتمال أمطار خلال 24 ساعة (${fmt(value)}%)`);
    case "rainChanceNext48h":
      return pos ? t("لا أمطار متوقعة خلال 48 ساعة") : t(`احتمال أمطار خلال 48 ساعة (${fmt(value)}%)`);
    case "rainAmountNext48h":
      return pos ? t("لا كميات أمطار تذكر") : t(`كمية أمطار متوقعة نحو ${fmt(value, 1)} مم`);
    case "uvIndex":
      return pos ? t(`مؤشر الأشعة فوق البنفسجية منخفض (${fmt(value)})`) : t(`أشعة فوق بنفسجية مرتفعة (${fmt(value)}) — استخدم واقي الشمس`);
    case "usAqi":
      return pos ? t(`جودة هواء جيدة (AQI ${fmt(value)})`) : t(`جودة الهواء منخفضة (AQI ${fmt(value)})`);
    case "dust":
      return pos ? t("مستوى الغبار منخفض") : t(`غبار وعوالق مرتفعة (${fmt(value)} µg/m³)`);
    case "dustNext48h":
      return pos ? t("لا غبار مرتفع متوقع") : t(`غبار متوقع خلال اليومين القادمين (حتى ${fmt(value)} µg/m³)`);
    case "visibility":
      return pos ? t("رؤية جيدة") : t(`رؤية منخفضة (${fmt(value / 1000, 1)} كم)`);
    case "waveHeight":
      return pos ? t(`أمواج هادئة (${fmt(value, 1)} م)`) : t(`أمواج مرتفعة (${fmt(value, 1)} م)`);
  }
}

const FACTOR_LABEL_AR: Record<FactorKey, string> = {
  temperature: "الحرارة",
  apparentTemperature: "الحرارة المحسوسة",
  humidity: "الرطوبة",
  windSpeed: "سرعة الرياح",
  windGusts: "هبات الرياح",
  precipitationProbability: "احتمال الأمطار",
  uvIndex: "الأشعة فوق البنفسجية",
  usAqi: "جودة الهواء",
  dust: "الغبار",
  visibility: "الرؤية",
  waveHeight: "ارتفاع الأمواج",
  nightTemperature: "الحرارة الليلية",
  maxApparentNext12h: "الحرارة القصوى",
  rainChanceNext24h: "الأمطار خلال 24 ساعة",
  rainChanceNext48h: "الأمطار خلال 48 ساعة",
  rainAmountNext48h: "كمية الأمطار",
  dustNext48h: "الغبار المتوقع",
  windMaxNext24h: "الرياح القصوى",
  gustsNext12h: "هبات الرياح",
};

export function factorLabelAr(f: FactorKey): string {
  return FACTOR_LABEL_AR[f];
}

// ---------------------------------------------------------------- score

export function levelOf(score: number): { level: ScoreLevel; labelAr: string } {
  if (score >= 80) return { level: "excellent", labelAr: "ممتاز" };
  if (score >= 65) return { level: "good", labelAr: "مناسب" };
  if (score >= 50) return { level: "fair", labelAr: "مناسب بشروط" };
  if (score >= 35) return { level: "poor", labelAr: "غير مفضل" };
  return { level: "bad", labelAr: "غير مناسب" };
}

export function scoreActivity(rule: ActivityRule, cond: Conditions & { lookAheadCodes?: number[] }): ActivityScore {
  const factors: FactorResult[] = rule.factors.map((fr) => {
    const v = cond[fr.factor];
    const value = finite(v) ? v : null;
    return { factor: fr.factor, value, weight: fr.weight, score: value == null ? null : evalCurve(fr.curve, value) };
  });

  const totalWeight = rule.factors.filter((f) => !f.optional).reduce((a, f) => a + f.weight, 0);
  const available = factors.filter((f) => f.score != null);
  const availWeight = available.reduce((a, f) => a + f.weight, 0);
  const requiredAvail = factors.filter((f, i) => f.score != null && !rule.factors[i].optional).reduce((a, f) => a + f.weight, 0);
  const dataCoverage = totalWeight ? requiredAvail / totalWeight : 0;

  if (!availWeight) {
    return {
      activity: rule.id,
      score: 0,
      level: "bad",
      labelAr: "بيانات غير كافية",
      reasons: [{ tone: "neutral", textAr: "لا تتوفر بيانات طقس كافية لحساب التقييم" }],
      factors,
      dataCoverage: 0,
    };
  }

  const weighted = available.reduce((a, f) => a + (f.score as number) * f.weight, 0) / availWeight;
  // One very bad, important factor should not be hidden by an average of good ones.
  const significant = available.filter((f) => f.weight >= 1.5);
  const worst = significant.length ? Math.min(...significant.map((f) => f.score as number)) : 100;
  let score = Math.min(weighted, worst + 35);

  const reasons: Reason[] = [];
  const capReasons: Reason[] = [];

  if (rule.daylight === "day" && cond.isDay === false) {
    score -= 15;
    capReasons.push({ tone: "negative", textAr: "خارج ساعات النهار" });
  } else if (rule.daylight === "night" && cond.isDay === true) {
    score -= 10;
  }

  const codes = rule.capsLookAhead ? (cond.lookAheadCodes ?? cond.weatherCodes) : cond.weatherCodes;
  let lowestCap: { cap: number; reasonAr: string } | null = null;
  for (const cap of rule.codeCaps) {
    if (codes.some((c) => cap.codes.includes(c)) && (!lowestCap || cap.cap < lowestCap.cap)) lowestCap = cap;
  }
  if (lowestCap && score > lowestCap.cap) {
    score = lowestCap.cap;
    capReasons.unshift({ tone: "negative", textAr: lowestCap.reasonAr });
  }

  // Most influential factors first: high weight × distance from neutral.
  const ranked = available
    .map((f) => ({ f, rule: rule.factors.find((r) => r.factor === f.factor)! }))
    .sort((a, b) => b.f.weight * Math.abs((b.f.score as number) - 60) - a.f.weight * Math.abs((a.f.score as number) - 60));
  for (const { f, rule: fr } of ranked) {
    const r = describe(f.factor, f.value as number, f.score as number, (f.value as number) > curvePeak(fr.curve));
    if (r && !reasons.some((x) => x.textAr === r.textAr)) reasons.push(r);
    if (reasons.length >= 4) break;
  }

  const missing = factors.filter((f, i) => f.score == null && f.weight >= 1.5 && rule.factors[i].optional);
  for (const m of missing.slice(0, 1)) {
    reasons.push({ tone: "neutral", textAr: `بيانات ${FACTOR_LABEL_AR[m.factor]} غير متوفرة لهذا الموقع` });
  }

  const final = Math.max(0, Math.min(100, Math.round(score)));
  return { activity: rule.id, score: final, ...levelOf(final), reasons: [...capReasons, ...reasons].slice(0, 5), factors, dataCoverage };
}

export function scoreAll(rules: ActivityRule[], cond: Conditions & { lookAheadCodes?: number[] }): ActivityScore[] {
  return rules.map((r) => scoreActivity(r, cond));
}

/** Score every activity for the current moment of a forecast. */
export function scoreNow(f: Forecast, rules: ActivityRule[], nowEpoch: number): ActivityScore[] {
  const i = currentHourIndex(f, nowEpoch);
  return scoreAll(rules, conditionsAt(f, i, true));
}
