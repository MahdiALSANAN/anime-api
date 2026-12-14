import { describe, expect, it } from "vitest";
import { compareMoments, bestTimeWindows } from "@/lib/scoring/best-time";
import { conditionsAt, currentHourIndex, evalCurve, scoreActivity, scoreNow } from "@/lib/scoring/engine";
import { getDefaultRule, DEFAULT_RULES } from "@/lib/scoring/rules";
import { mergeRules } from "@/lib/scoring/schema";
import { makeForecast, T0 } from "../fixtures/forecast";

const rule = (id: string) => getDefaultRule(id)!;

describe("evalCurve", () => {
  const c: [number, number][] = [[0, 100], [10, 50], [20, 0]];
  it("interpolates and clamps", () => {
    expect(evalCurve(c, -5)).toBe(100);
    expect(evalCurve(c, 5)).toBe(75);
    expect(evalCurve(c, 15)).toBe(25);
    expect(evalCurve(c, 99)).toBe(0);
  });
});

describe("scoreActivity", () => {
  it("rates mild, calm, clear weather highly for walking with positive reasons", () => {
    const f = makeForecast();
    const s = scoreActivity(rule("walking"), conditionsAt(f, 10, true));
    expect(s.score).toBeGreaterThanOrEqual(85);
    expect(s.level).toBe("excellent");
    expect(s.reasons.some((r) => r.tone === "positive")).toBe(true);
  });

  it("extreme heat pulls the score down even when other factors are perfect", () => {
    const f = makeForecast(() => ({ apparentTemperature: 46, temperature: 44 }));
    const s = scoreActivity(rule("walking"), conditionsAt(f, 10, true));
    expect(s.score).toBeLessThanOrEqual(35);
    expect(s.reasons[0].textAr).toContain("مرتفعة");
  });

  it("thunderstorms cap the score and explain why", () => {
    const f = makeForecast((i) => (i >= 10 && i <= 12 ? { weatherCode: 95 } : {}));
    const s = scoreActivity(rule("bbq"), conditionsAt(f, 10, true));
    expect(s.score).toBeLessThanOrEqual(15);
    expect(s.reasons[0].textAr).toBe("عواصف رعدية متوقعة");
  });

  it("strong wind makes camping unfavourable", () => {
    const f = makeForecast(() => ({ windSpeed: 45, windGusts: 70 }));
    const s = scoreActivity(rule("camping"), conditionsAt(f, 10, true));
    expect(s.score).toBeLessThan(50);
    expect(s.reasons.some((r) => r.textAr.includes("رياح"))).toBe(true);
  });

  it("car wash looks 48h ahead: rain tomorrow lowers today's score", () => {
    const dry = scoreActivity(rule("car_wash"), conditionsAt(makeForecast(), 10, true));
    const wet = scoreActivity(
      rule("car_wash"),
      conditionsAt(makeForecast((i) => (i === 40 ? { precipitationProbability: 80, precipitation: 6, weatherCode: 63 } : {})), 10, true),
    );
    expect(dry.score).toBeGreaterThan(85);
    expect(wet.score).toBeLessThan(50);
  });

  it("missing optional data is skipped and reported, not invented", () => {
    const f = makeForecast(() => ({ waveHeight: null, usAqi: null, pm10: null, pm25: null, dust: null }));
    const s = scoreActivity(rule("beach"), conditionsAt(f, 12, true));
    const wave = s.factors.find((x) => x.factor === "waveHeight")!;
    expect(wave.value).toBeNull();
    expect(s.score).toBeGreaterThan(0);
    expect(s.reasons.some((r) => r.tone === "neutral" && r.textAr.includes("الأمواج"))).toBe(true);
  });

  it("no data at all → explicit 'insufficient data' result", () => {
    const f = makeForecast(() => ({
      temperature: null, apparentTemperature: null, humidity: null, windSpeed: null, windGusts: null,
      precipitationProbability: null, uvIndex: null, usAqi: null, dust: null, visibility: null, pm10: null, pm25: null,
    }));
    f.current = { ...f.current, temperature: null, apparentTemperature: null, humidity: null, windSpeed: null, windGusts: null, uvIndex: null, visibility: null };
    const s = scoreActivity(rule("walking"), conditionsAt(f, 10, true));
    expect(s.labelAr).toBe("بيانات غير كافية");
    expect(s.dataCoverage).toBe(0);
  });

  it("weights differ per activity (wind matters more for camping than walking)", () => {
    const f = makeForecast(() => ({ windSpeed: 32, windGusts: 45 }));
    const walk = scoreActivity(rule("walking"), conditionsAt(f, 10, true));
    const camp = scoreActivity(rule("camping"), conditionsAt(f, 10, true));
    expect(camp.score).toBeLessThan(walk.score);
  });

  it("scoreNow returns a result for every configured activity", () => {
    const f = makeForecast();
    const all = scoreNow(f, DEFAULT_RULES, f.current.epoch);
    expect(all.map((a) => a.activity)).toEqual(DEFAULT_RULES.map((r) => r.id));
  });
});

describe("best time to go", () => {
  it("finds the cool evening window on a hot day", () => {
    // Hot midday (local 10:00–16:00), pleasant evening 18:00–21:00.
    const f = makeForecast((i) => {
      const h = i % 24;
      if (h >= 10 && h <= 16) return { apparentTemperature: 41, temperature: 39, uvIndex: 9 };
      if (h >= 18 && h <= 21) return { apparentTemperature: 25, temperature: 25, uvIndex: 0 };
      return { apparentTemperature: 33, temperature: 32 };
    });
    const now = T0 + 10 * 3600 + 300; // 10:05 local
    const r = bestTimeWindows(f, rule("walking"), now);
    expect(r.windows.length).toBeGreaterThan(0);
    const startLocalHour = new Date((r.windows[0].startEpoch + 10800) * 1000).getUTCHours();
    expect(startLocalHour).toBeGreaterThanOrEqual(18);
    expect(startLocalHour).toBeLessThanOrEqual(21);
    expect(r.coverage!.fromEpoch).toBe(T0 + 10 * 3600);
  });

  it("returns no window (with a reason) instead of inventing one", () => {
    const f = makeForecast(() => ({ apparentTemperature: 47, temperature: 45 }));
    const r = bestTimeWindows(f, rule("walking"), f.current.epoch);
    expect(r.windows).toHaveLength(0);
    expect(r.noWindowReasonAr).toBeTruthy();
  });

  it("compares now / +2h / evening / night / tomorrow morning", () => {
    const f = makeForecast();
    const m = compareMoments(f, rule("general"), f.current.epoch);
    expect(m.map((x) => x.key)).toEqual(["now", "in2h", "evening", "night", "tomorrowMorning"]);
    expect(m.find((x) => x.key === "evening")!.labelAr).toBe("المساء");
    expect(m.find((x) => x.key === "tomorrowMorning")!.labelAr).toBe("صباح الغد");
  });

  it("currentHourIndex picks the hour containing now", () => {
    const f = makeForecast();
    expect(currentHourIndex(f, T0 + 5 * 3600 + 1799)).toBe(5);
  });
});

describe("rule overrides", () => {
  it("applies valid overrides and ignores invalid ones", () => {
    const merged = mergeRules([
      { activity_id: "walking", rules: { daylight: "day", nameAr: "مشي" } },
      { activity_id: "beach", rules: { factors: [{ factor: "nope", weight: 1, curve: [[0, 1]] }] } },
    ]);
    expect(merged.find((r) => r.id === "walking")!.daylight).toBe("day");
    expect(merged.find((r) => r.id === "beach")).toEqual(getDefaultRule("beach"));
  });
});
