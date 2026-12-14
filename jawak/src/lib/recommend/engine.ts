import { formatDistanceAr } from "@/lib/geo/distance";
import { CATEGORIES, getCategory, getGroup } from "@/lib/places/categories";
import type { Place } from "@/lib/places/types";
import type { ActivityId, ActivityScore } from "@/lib/scoring/types";
import type { BestTimeResult } from "@/lib/scoring/best-time";
import { localHour } from "@/lib/scoring/engine";

/**
 * JAWAK SMART RECOMMENDATIONS — deterministic ranking over REAL inputs only:
 * live weather scores + places returned by the configured provider.
 * If an AI model is added later it must consume these same results, never replace them.
 */

export type GroupType = "solo" | "family" | "friends";
export type Budget = "any" | "free" | "low" | "medium" | "high";
export type Setting = "any" | "indoor" | "outdoor";

export interface OutingRequest {
  group: GroupType;
  people: number;
  budget: Budget;
  /** category slug, group slug or "any" */
  interest: string;
  maxKm: number;
  hours: number;
  setting: Setting;
}

const POOLS: Record<GroupType, string[]> = {
  family: ["parks", "gardens", "playgrounds", "beaches", "entertainment-centers", "family-restaurants", "amusement-parks", "malls", "museums"],
  friends: ["cafes", "bowling", "karting", "escape-rooms", "outdoor-seating", "beaches", "walking-tracks", "campsites", "restaurants"],
  solo: ["cafes", "walking-tracks", "corniche", "museums", "beaches", "parks", "bakeries-desserts", "malls"],
};

type Scores = Partial<Record<ActivityId, ActivityScore>>;

/** 0..100: how well a category fits the current weather. */
export function weatherFit(categorySlug: string, scores: Scores): number {
  const cat = getCategory(categorySlug);
  if (!cat) return 50;
  const general = scores.general?.score ?? 60;
  switch (cat.environment) {
    case "indoor":
      return general < 50 ? 90 : 60;
    case "unknown":
      return 70;
    case "outdoor":
      return scores[cat.activity ?? "general"]?.score ?? general;
    case "mixed":
      return Math.round(((scores[cat.activity ?? "general"]?.score ?? general) + 70) / 2);
  }
}

export function effectiveRadiusKm(req: Pick<OutingRequest, "maxKm" | "hours">): number {
  const byTime = req.hours <= 2 ? 15 : req.hours <= 4 ? 40 : 100;
  return Math.max(2, Math.min(req.maxKm, byTime));
}

/** Pick which categories to query (max 4), ordered by fit. */
export function candidateCategories(req: OutingRequest, scores: Scores): string[] {
  let pool: string[];
  const group = getGroup(req.interest);
  if (group) pool = group.categories;
  else if (getCategory(req.interest)) pool = [req.interest, ...POOLS[req.group].filter((c) => c !== req.interest)];
  else pool = POOLS[req.group];

  if (req.budget === "free") {
    const free = ["parks", "gardens", "beaches", "corniche", "walking-tracks", "playgrounds", "cycling-tracks"];
    pool = [...pool.filter((c) => free.includes(c)), ...free.filter((c) => !pool.includes(c))];
  }

  pool = pool.filter((slug) => {
    const env = getCategory(slug)?.environment;
    if (req.setting === "indoor") return env === "indoor" || env === "unknown";
    if (req.setting === "outdoor") return env === "outdoor" || env === "mixed";
    return true;
  });

  const explicit = getCategory(req.interest) ? req.interest : null;
  return pool
    .map((slug, i) => ({ slug, fit: weatherFit(slug, scores) + (slug === explicit ? 100 : 0) - i * 0.5 }))
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 4)
    .map((x) => x.slug);
}

export interface RankedSuggestion {
  place: Place;
  score: number;
  reasonsAr: string[];
}

function budgetAllows(place: Place, budget: Budget): boolean {
  if (place.priceLevel == null) return true;
  if (budget === "free") return place.priceLevel <= 1;
  if (budget === "low") return place.priceLevel <= 2;
  if (budget === "medium") return place.priceLevel <= 3;
  return true;
}

export function rankSuggestions(
  req: OutingRequest,
  placesByCategory: Record<string, Place[]>,
  scores: Scores,
  limit = 5,
): RankedSuggestion[] {
  const radius = effectiveRadiusKm(req);
  const all: RankedSuggestion[] = [];
  for (const [slug, places] of Object.entries(placesByCategory)) {
    const fit = weatherFit(slug, scores);
    const cat = getCategory(slug);
    for (const p of places) {
      if (p.openNow === false) continue;
      if (!budgetAllows(p, req.budget)) continue;
      if (p.distanceKm != null && p.distanceKm > radius) continue;
      if (req.group === "family" && p.goodForChildren === false) continue;

      const ratingScore =
        p.rating != null ? Math.max(0, Math.min(100, ((p.rating - 3) / 2) * 100)) * Math.min(1, Math.log10((p.ratingCount ?? 1) + 1) / 2.5) : 45;
      const distanceScore = p.distanceKm != null ? Math.max(0, 100 * (1 - p.distanceKm / radius)) : 50;
      const openScore = p.openNow === true ? 100 : 60;
      const score = Math.round(fit * 0.35 + ratingScore * 0.25 + distanceScore * 0.25 + openScore * 0.15);

      const reasons: string[] = [];
      if (cat?.environment === "indoor" && (scores.general?.score ?? 100) < 50) reasons.push("خيار داخلي مناسب لأن الجو الخارجي غير مريح الآن");
      else if (cat?.environment === "outdoor" && fit >= 65) reasons.push(`الجو مناسب لهذا النوع من الأماكن الآن (${fit}/100)`);
      else if (cat?.environment === "outdoor" && fit < 50) reasons.push(`الجو الخارجي ليس مثالياً الآن (${fit}/100) — راجع أفضل وقت للخروج`);
      if (p.distanceKm != null) reasons.push(`يبعد ${formatDistanceAr(p.distanceKm)} تقريباً (خط مستقيم)`);
      if (p.rating != null) reasons.push(`تقييم ${p.rating.toFixed(1)}${p.ratingCount ? ` من ${p.ratingCount.toLocaleString("en")} مراجعة` : ""}`);
      if (p.openNow === true) reasons.push("مفتوح الآن");
      if (req.group === "family" && p.goodForChildren) reasons.push("مناسب للأطفال حسب بيانات المزود");
      if (req.budget === "free" && p.priceLevel == null) reasons.push("تحقق من رسوم الدخول إن وجدت");

      all.push({ place: { ...p, category: p.category ?? slug }, score, reasonsAr: reasons });
    }
  }
  all.sort((a, b) => b.score - a.score);
  const perCat = new Map<string, number>();
  const out: RankedSuggestion[] = [];
  const seen = new Set<string>();
  for (const s of all) {
    const c = s.place.category ?? "";
    if (seen.has(s.place.id) || (perCat.get(c) ?? 0) >= 2) continue;
    seen.add(s.place.id);
    perCat.set(c, (perCat.get(c) ?? 0) + 1);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

// ------------------------------------------------------------- smart messages

export interface SmartMessage {
  tone: "good" | "info" | "warn";
  textAr: string;
  href?: string;
  icon: string;
}

export function smartMessages(
  scores: Scores,
  best: Partial<Record<ActivityId, BestTimeResult>>,
  ctx: { utcOffsetSeconds: number; apparentNow: number | null; rainChanceNext24h: number | null; nearbyCounts?: Partial<Record<string, number>> },
): SmartMessage[] {
  const out: SmartMessage[] = [];
  const evening = (r?: BestTimeResult) => {
    const w = r?.windows[0];
    if (!w) return false;
    const h = localHour(w.startEpoch, ctx.utcOffsetSeconds);
    return h >= 16 && w.avgScore >= 65;
  };
  const general = scores.general?.score ?? null;

  if (general != null && general < 45 && (ctx.apparentNow ?? 0) >= 36) {
    out.push({ tone: "warn", icon: "Thermometer", textAr: "الحرارة مرتفعة الآن، وهذه أماكن داخلية قريبة قد تناسبك", href: "/search?q=أماكن داخلية قريبة مني" });
  }
  if ((scores.walking?.score ?? 0) >= 70) {
    const n = ctx.nearbyCounts?.parks ?? ctx.nearbyCounts?.["walking-tracks"];
    out.push({
      tone: "good",
      icon: "Footprints",
      textAr: n ? `الجو مناسب للمشي الآن، ووجدنا لك ${n} أماكن قريبة تناسب المشي` : "الجو مناسب للمشي الآن",
      href: "/places/walking-tracks",
    });
  } else if (evening(best.walking)) {
    out.push({ tone: "info", icon: "Sunset", textAr: "الجو أفضل للمشي في المساء — راجع أفضل وقت للخروج", href: "/best-time" });
  }
  if (evening(best.beach)) {
    out.push({ tone: "good", icon: "Waves", textAr: "الجو اليوم مناسب للجلوس على البحر في المساء", href: "/places/beaches" });
  } else if ((scores.beach?.score ?? 0) >= 70) {
    out.push({ tone: "good", icon: "Waves", textAr: "الجو مناسب لزيارة البحر الآن", href: "/places/beaches" });
  }
  if ((scores.camping?.score ?? 0) >= 70) {
    out.push({ tone: "good", icon: "Tent", textAr: "الليلة القادمة تبدو مناسبة للتخييم أو الكشتة", href: "/places/campsites" });
  }
  if ((ctx.rainChanceNext24h ?? 0) >= 50) {
    out.push({ tone: "warn", icon: "CloudRain", textAr: `احتمال أمطار خلال الـ24 ساعة القادمة (${Math.round(ctx.rainChanceNext24h!)}%)` });
  }
  if ((scores.car_wash?.score ?? 100) < 40) {
    out.push({ tone: "info", icon: "Car", textAr: "قد يكون من الأفضل تأجيل غسيل السيارة — أمطار أو غبار متوقع", href: "/outdoor-score#car_wash" });
  }
  if (!out.length && general != null) {
    out.push(
      general >= 65
        ? { tone: "good", icon: "Sun", textAr: "الجو مناسب للطلعات الخارجية الآن", href: "/suggest" }
        : { tone: "info", icon: "Sparkles", textAr: "استخدم «اقترح لي طلعة» لنقترح عليك خيارات تناسب الجو الحالي", href: "/suggest" },
    );
  }
  return out.slice(0, 4);
}

export const ALL_CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);
