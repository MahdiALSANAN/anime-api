import type { ActivityScore } from "@/lib/scoring/types";
import { getCategory } from "./categories";
import type { Place } from "./types";

export interface SuitabilityTag {
  tone: "good" | "ok" | "warn" | "info";
  textAr: string;
}

export interface WeatherContext {
  /** Activity scores for "now". */
  now: Partial<Record<string, ActivityScore>>;
  /** Local hour when the best window for each activity starts (if any). */
  bestStartHour?: Partial<Record<string, number>>;
}

/**
 * Weather suitability tag for a place card. Based ONLY on the category's real nature and
 * on attributes the provider returned (e.g. outdoorSeating) — never on assumptions about
 * a specific place. Returns null when there is nothing reliable to say.
 */
export function suitabilityTag(place: Place, ctx: WeatherContext | null): SuitabilityTag | null {
  if (!ctx) return null;
  const cat = place.category ? getCategory(place.category) : undefined;
  if (!cat) return null;
  const general = ctx.now.general?.score;

  if (cat.environment === "indoor") {
    if (general != null && general < 50) return { tone: "good", textAr: "خيار داخلي مناسب للجو الحالي" };
    return null;
  }

  // Cafés/restaurants: only talk about outdoor seating when the provider confirms it exists.
  if (cat.environment === "unknown") {
    if (place.outdoorSeating !== true) return null;
    const s = ctx.now.outdoor_seating?.score;
    if (s == null) return null;
    if (s >= 65) return { tone: "good", textAr: "الجو مناسب لجلساته الخارجية الآن" };
    if (s >= 50) return { tone: "ok", textAr: "جلساته الخارجية مناسبة بشروط" };
    const h = ctx.bestStartHour?.outdoor_seating;
    if (h != null && h >= 16) return { tone: "warn", textAr: "يفضل الجلوس في الخارج مساءً" };
    return { tone: "warn", textAr: "الطقس غير مناسب للجلسات الخارجية حالياً" };
  }

  const activity = cat.activity ?? "general";
  const s = ctx.now[activity]?.score;
  if (s == null) return null;
  if (s >= 65) return { tone: "good", textAr: "مناسب للجو الحالي" };
  if (s >= 50) return { tone: "ok", textAr: "مناسب بشروط" };
  const h = ctx.bestStartHour?.[activity];
  if (h != null && h >= 16) return { tone: "warn", textAr: "يفضل زيارته مساءً" };
  if (cat.environment === "mixed") return { tone: "info", textAr: "اختر الأوقات الألطف للأجزاء الخارجية" };
  return { tone: "warn", textAr: "الطقس غير مناسب للأنشطة الخارجية حالياً" };
}

export const PRICE_LABEL_AR = ["مجاني", "رخيص", "متوسط", "مرتفع", "مرتفع جداً"];

/** Build the suitability context from a full outlook. */
export function outlookWeatherContext(outlook: { scores: ActivityScore[]; bestStartHour: Partial<Record<string, number>> }): WeatherContext {
  return { now: Object.fromEntries(outlook.scores.map((s) => [s.activity, s])), bestStartHour: outlook.bestStartHour };
}
