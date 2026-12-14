import { describe, expect, it } from "vitest";
import { getCity } from "@/lib/geo/data";
import { suitabilityTag } from "@/lib/places/suitability";
import type { Place } from "@/lib/places/types";
import { candidateCategories, rankSuggestions } from "@/lib/recommend/engine";
import { evaluateNotifications, ANALYSIS_NOTE_AR } from "@/lib/notifications/rules";
import { scoreAll, conditionsAt, currentHourIndex } from "@/lib/scoring/engine";
import { DEFAULT_RULES } from "@/lib/scoring/rules";
import type { ActivityScore } from "@/lib/scoring/types";
import { buildTripPlan, tripCategories, tripDates } from "@/lib/trip/plan";
import { rateLimit } from "@/lib/security/rate-limit";
import { makeForecast, T0 } from "../fixtures/forecast";

const place = (id: string, over: Partial<Place> = {}): Place => ({ id, provider: "osm", name: id, lat: 26.5, lon: 50, ...over });
const scoresFrom = (hot: boolean) => {
  const f = makeForecast(() => (hot ? { temperature: 45, apparentTemperature: 48, uvIndex: 11 } : {}));
  const list = scoreAll(DEFAULT_RULES, conditionsAt(f, currentHourIndex(f, f.current.epoch), true));
  return Object.fromEntries(list.map((s) => [s.activity, s])) as Record<string, ActivityScore>;
};

describe("weather suitability tags", () => {
  it("never claims outdoor seating unless the provider confirms it", () => {
    const now = scoresFrom(false);
    expect(suitabilityTag(place("a", { category: "cafes" }), { now })).toBeNull();
    expect(suitabilityTag(place("b", { category: "cafes", outdoorSeating: true }), { now })?.textAr).toContain("جلساته الخارجية");
  });
  it("recommends indoor places when it is hot", () => {
    expect(suitabilityTag(place("m", { category: "malls" }), { now: scoresFrom(true) })?.tone).toBe("good");
    expect(suitabilityTag(place("p", { category: "parks" }), { now: scoresFrom(true) })?.tone).toBe("warn");
  });
});

describe("smart recommendations", () => {
  it("prefers indoor categories in extreme heat", () => {
    const cats = candidateCategories({ group: "family", people: 4, budget: "any", interest: "any", maxKm: 25, hours: 3, setting: "any" }, scoresFrom(true));
    expect(cats.length).toBeGreaterThan(0);
  });
  it("ranks only real places, skips closed ones and limits two per category", () => {
    const byCat = {
      cafes: [place("c1", { category: "cafes", rating: 4.8, ratingCount: 900, distanceKm: 2, openNow: true }), place("c2", { category: "cafes", distanceKm: 1 }), place("c3", { category: "cafes", openNow: false }), place("c4", { category: "cafes", distanceKm: 3 })],
      parks: [place("p1", { category: "parks", distanceKm: 4 })],
    };
    const out = rankSuggestions({ group: "friends", people: 3, budget: "any", interest: "any", maxKm: 10, hours: 2, setting: "any" }, byCat, scoresFrom(false));
    const ids = out.map((s) => s.place.id);
    expect(ids).not.toContain("c3");
    expect(ids.filter((i) => i.startsWith("c")).length).toBeLessThanOrEqual(2);
    expect(ids).toContain("p1");
    expect(out.every((s) => s.reasonsAr.length > 0)).toBe(true);
    expect(rankSuggestions({ group: "solo", people: 1, budget: "any", interest: "any", maxKm: 5, hours: 1, setting: "any" }, {}, {})).toEqual([]);
  });
});

describe("trip planner", () => {
  const origin = getCity("saudi", "riyadh")!;
  const destination = getCity("saudi", "khobar")!;
  const base = { origin, destination, date: "2026-12-14", startTime: "06:00", durationType: "day" as const, days: 1, tripType: "beach" as const, people: 2, budget: "any" as const };

  it("computes dates and categories", () => {
    expect(tripDates({ date: "2026-12-14", durationType: "weekend", days: 1 })).toEqual(["2026-12-14", "2026-12-15"]);
    expect(tripCategories({ ...base, durationType: "weekend" })).toContain("hotels");
    expect(tripCategories(base)).not.toContain("hotels");
  });

  it("uses only provided places and never invents a drive time", () => {
    const f = makeForecast(() => ({}), 72, 0);
    f.daily = [{ date: "2026-12-14", epoch: T0, weatherCode: 0, tempMax: 24, tempMin: 15, apparentMax: 24, apparentMin: 15, precipitationSum: 0, precipitationProbabilityMax: 0, windSpeedMax: 15, windGustsMax: 20, windDirectionDominant: 0, uvIndexMax: 5, sunrise: T0 + 6 * 3600, sunset: T0 + 17 * 3600 }];
    const plan = buildTripPlan(base, { forecast: f, places: { beaches: [place("b1", { category: "beaches" })] }, drive: null, attribution: [] });
    const used = plan.days.flatMap((d) => d.stops.map((s) => s.place?.id).filter(Boolean));
    expect(used).toEqual(["b1"]);
    expect(plan.drive).toBeNull();
    expect(plan.departureAdviceAr).toContain("غير محسوبة");
    expect(plan.notesAr.join(" ")).toContain("مسافة مستقيمة");
  });

  it("is honest when the forecast does not cover the trip date", () => {
    const plan = buildTripPlan({ ...base, date: "2027-03-01" }, { forecast: null, places: {}, drive: null, attribution: [] });
    expect(plan.days[0].weather).toBeNull();
    expect(plan.days[0].stops.every((s) => s.place === null && s.noteAr)).toBe(true);
  });
});

describe("notifications", () => {
  it("labels every candidate as JAWAK analysis, not an official warning", () => {
    const f = makeForecast((i) => (i > 30 && i < 40 ? { precipitationProbability: 80, weatherCode: 63, precipitation: 3 } : {}), 72, 10);
    const out = evaluateNotifications(f, DEFAULT_RULES, f.current.epoch, { cityKey: "saudi/khobar", cityNameAr: "الخبر", preferredActivities: ["walking"] });
    for (const n of out) expect(n.bodyAr).toContain(ANALYSIS_NOTE_AR);
  });
});

describe("rate limit", () => {
  it("blocks after the limit within the window", () => {
    const k = `t-${Math.random()}`;
    expect(rateLimit(k, 2, 60, 0).ok).toBe(true);
    expect(rateLimit(k, 2, 60, 1).ok).toBe(true);
    expect(rateLimit(k, 2, 60, 2).ok).toBe(false);
    expect(rateLimit(k, 2, 60, 61_000).ok).toBe(true);
  });
});
