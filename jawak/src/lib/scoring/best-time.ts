import type { Forecast } from "@/lib/weather/types";
import { conditionsAt, currentHourIndex, levelOf, localHour, scoreActivity } from "./engine";
import type { ActivityRule, ActivityScore, ScoreLevel } from "./types";

export interface HourSlotScore {
  epoch: number;
  score: number;
  temperature: number | null;
  weatherCode: number | null;
}

export interface TimeWindow {
  startEpoch: number;
  /** Exclusive end (start of the hour after the last slot). */
  endEpoch: number;
  avgScore: number;
  peakScore: number;
  level: ScoreLevel;
  labelAr: string;
}

export interface BestTimeResult {
  activity: string;
  windows: TimeWindow[];
  slots: HourSlotScore[];
  /** The forecast period actually evaluated. */
  coverage: { fromEpoch: number; toEpoch: number } | null;
  /** Shown when no window reaches the minimum score. */
  noWindowReasonAr?: string;
}

const MIN_GOOD_SCORE = 55;

/** Score every hour from now through `horizonHours` (slot 0 uses current observations). */
export function scoreHours(f: Forecast, rule: ActivityRule, nowEpoch: number, horizonHours = 48, useCurrent = true): HourSlotScore[] {
  const start = currentHourIndex(f, nowEpoch);
  const end = Math.min(f.hourly.length, start + horizonHours);
  const out: HourSlotScore[] = [];
  for (let i = start; i < end; i++) {
    const s = scoreActivity(rule, conditionsAt(f, i, useCurrent && i === start));
    out.push({ epoch: f.hourly[i].epoch, score: s.score, temperature: f.hourly[i].temperature, weatherCode: f.hourly[i].weatherCode });
  }
  return out;
}

/**
 * Find the best non-overlapping windows. Calculated only from forecast data — if no hour
 * reaches a usable score, no window is invented.
 */
export function bestTimeWindows(
  f: Forecast,
  rule: ActivityRule,
  nowEpoch: number,
  horizonHours = 48,
  maxWindows = 3,
  useCurrent = true,
): BestTimeResult {
  const slots = scoreHours(f, rule, nowEpoch, horizonHours, useCurrent);
  if (!slots.length) {
    return { activity: rule.id, windows: [], slots, coverage: null, noWindowReasonAr: "لا تتوفر بيانات توقعات للفترة القادمة" };
  }
  const coverage = { fromEpoch: slots[0].epoch, toEpoch: slots[slots.length - 1].epoch + 3600 };
  const used = new Array(slots.length).fill(false);
  const windows: TimeWindow[] = [];

  for (let n = 0; n < maxWindows; n++) {
    let best: { i: number; len: number; avg: number } | null = null;
    for (let len = rule.maxWindowHours; len >= rule.minWindowHours; len--) {
      for (let i = 0; i + len <= slots.length; i++) {
        let ok = true;
        let sum = 0;
        for (let k = i; k < i + len; k++) {
          if (used[k] || slots[k].score < MIN_GOOD_SCORE) {
            ok = false;
            break;
          }
          sum += slots[k].score;
        }
        if (!ok) continue;
        const avg = sum / len;
        // Prefer higher average; on ties prefer longer, then earlier.
        if (!best || avg > best.avg + 0.5 || (Math.abs(avg - best.avg) <= 0.5 && len > best.len)) {
          best = { i, len, avg };
        }
      }
    }
    if (!best) break;
    for (let k = Math.max(0, best.i - 1); k < Math.min(slots.length, best.i + best.len + 1); k++) used[k] = true;
    const seg = slots.slice(best.i, best.i + best.len);
    const avg = Math.round(best.avg);
    windows.push({
      startEpoch: seg[0].epoch,
      endEpoch: seg[seg.length - 1].epoch + 3600,
      avgScore: avg,
      peakScore: Math.max(...seg.map((s) => s.score)),
      ...levelOf(avg),
    });
  }

  windows.sort((a, b) => b.avgScore - a.avgScore || a.startEpoch - b.startEpoch);
  return {
    activity: rule.id,
    windows,
    slots,
    coverage,
    noWindowReasonAr: windows.length
      ? undefined
      : "لا توجد فترة مناسبة لهذا النشاط خلال الفترة التي تغطيها التوقعات الحالية",
  };
}

export type MomentKey = "now" | "in2h" | "evening" | "night" | "tomorrowMorning";

export interface MomentScore {
  key: MomentKey;
  labelAr: string;
  epoch: number;
  temperature: number | null;
  apparentTemperature: number | null;
  weatherCode: number | null;
  score: ActivityScore;
}

/** Next hourly slot at local hour `hour`, strictly after `afterEpoch`. */
function nextLocalHourIndex(f: Forecast, afterEpoch: number, hour: number): number {
  const off = f.location.utcOffsetSeconds;
  return f.hourly.findIndex((h) => h.epoch > afterEpoch && localHour(h.epoch, off) === hour);
}

function sameLocalDate(a: number, b: number, off: number) {
  return new Date((a + off) * 1000).toISOString().slice(0, 10) === new Date((b + off) * 1000).toISOString().slice(0, 10);
}

/** Compare: now, in 2 hours, this evening, tonight, tomorrow morning. */
export function compareMoments(f: Forecast, rule: ActivityRule, nowEpoch: number): MomentScore[] {
  const off = f.location.utcOffsetSeconds;
  const nowIdx = currentHourIndex(f, nowEpoch);
  const out: MomentScore[] = [];
  const push = (key: MomentKey, labelAr: string, idx: number, useCurrent = false) => {
    if (idx < 0 || idx >= f.hourly.length) return;
    const h = f.hourly[idx];
    out.push({
      key,
      labelAr,
      epoch: useCurrent ? f.current.epoch : h.epoch,
      temperature: useCurrent ? f.current.temperature : h.temperature,
      apparentTemperature: useCurrent ? f.current.apparentTemperature : h.apparentTemperature,
      weatherCode: useCurrent ? f.current.weatherCode : h.weatherCode,
      score: scoreActivity(rule, conditionsAt(f, idx, useCurrent)),
    });
  };

  push("now", "الآن", nowIdx, true);
  push("in2h", "بعد ساعتين", nowIdx + 2);

  const eveningIdx = nextLocalHourIndex(f, nowEpoch + 3600, 18);
  if (eveningIdx >= 0) {
    push("evening", sameLocalDate(f.hourly[eveningIdx].epoch, nowEpoch, off) ? "المساء" : "مساء الغد", eveningIdx);
  }
  const nightIdx = nextLocalHourIndex(f, nowEpoch + 3600, 22);
  if (nightIdx >= 0) {
    push("night", sameLocalDate(f.hourly[nightIdx].epoch, nowEpoch, off) ? "الليل" : "ليلة الغد", nightIdx);
  }
  const morningIdx = nextLocalHourIndex(f, nowEpoch + 3600, 7);
  if (morningIdx >= 0) {
    push(
      "tomorrowMorning",
      sameLocalDate(f.hourly[morningIdx].epoch, nowEpoch, off) ? "صباح اليوم" : "صباح الغد",
      morningIdx,
    );
  }
  return out;
}

/** Hourly scores and best windows within one local calendar day (for trip planning). */
export function bestWindowsForDate(f: Forecast, rule: ActivityRule, date: string, fromHour = 6, toHour = 23, maxWindows = 2): BestTimeResult | null {
  const off = f.location.utcOffsetSeconds;
  const idx = f.hourly
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => {
      const d = new Date((h.epoch + off) * 1000);
      const hr = d.getUTCHours();
      return d.toISOString().slice(0, 10) === date && hr >= fromHour && hr <= toHour;
    })
    .map(({ i }) => i);
  if (!idx.length) return null;
  const first = idx[0];
  // Reuse the main algorithm by treating the first hour of the range as "now".
  const result = bestTimeWindows({ ...f, hourly: f.hourly.slice(0, idx[idx.length - 1] + 1) }, rule, f.hourly[first].epoch, idx.length, maxWindows, false);
  return result;
}
