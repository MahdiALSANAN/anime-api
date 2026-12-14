import { smartMessages, type SmartMessage } from "@/lib/recommend/engine";
import { bestTimeWindows, compareMoments, type BestTimeResult, type MomentScore } from "@/lib/scoring/best-time";
import { conditionsAt, currentHourIndex, localHour, scoreAll } from "@/lib/scoring/engine";
import type { ActivityId, ActivityRule, ActivityScore } from "@/lib/scoring/types";
import type { Forecast } from "@/lib/weather/types";

/** Everything the UI needs to answer "how is the weather and when should I go out?". */
export interface Outlook {
  forecast: Forecast;
  /** The reference "now" the analysis used (unix seconds). */
  nowEpoch: number;
  scores: ActivityScore[];
  best: BestTimeResult[];
  moments: Partial<Record<ActivityId, MomentScore[]>>;
  messages: SmartMessage[];
  rules: Pick<ActivityRule, "id" | "nameAr" | "icon" | "descriptionAr" | "horizonNoteAr">[];
  /** Local hour at which the best window of each activity starts (for place tags). */
  bestStartHour: Partial<Record<ActivityId, number>>;
}

export function buildOutlook(
  forecast: Forecast,
  rules: ActivityRule[],
  nowEpoch: number,
  opts: { trimHours?: number; nearbyCounts?: Partial<Record<string, number>> } = {},
): Outlook {
  const idx = currentHourIndex(forecast, nowEpoch);
  const cond = conditionsAt(forecast, idx, true);
  const scores = scoreAll(rules, cond);
  const best = rules.map((r) => bestTimeWindows(forecast, r, nowEpoch, 48));
  const moments: Outlook["moments"] = {};
  for (const r of rules) moments[r.id] = compareMoments(forecast, r, nowEpoch);

  const byId = Object.fromEntries(scores.map((s) => [s.activity, s])) as Partial<Record<ActivityId, ActivityScore>>;
  const bestById = Object.fromEntries(best.map((b) => [b.activity, b])) as Partial<Record<ActivityId, BestTimeResult>>;
  const bestStartHour: Outlook["bestStartHour"] = {};
  for (const b of best) {
    if (b.windows[0]) bestStartHour[b.activity as ActivityId] = localHour(b.windows[0].startEpoch, forecast.location.utcOffsetSeconds);
  }

  const messages = smartMessages(byId, bestById, {
    utcOffsetSeconds: forecast.location.utcOffsetSeconds,
    apparentNow: forecast.current.apparentTemperature,
    rainChanceNext24h: cond.rainChanceNext24h ?? null,
    nearbyCounts: opts.nearbyCounts,
  });

  const f = opts.trimHours
    ? { ...forecast, hourly: forecast.hourly.slice(Math.max(0, idx), idx + opts.trimHours) }
    : forecast;

  return {
    forecast: f,
    nowEpoch,
    scores,
    best: best.map((b) => ({ ...b, slots: b.slots.slice(0, 24) })),
    moments,
    messages,
    rules: rules.map(({ id, nameAr, icon, descriptionAr, horizonNoteAr }) => ({ id, nameAr, icon, descriptionAr, horizonNoteAr })),
    bestStartHour,
  };
}

/** Data older than this is shown as "not live". Open-Meteo "current" refreshes every 15 min. */
export const STALE_AFTER_SECONDS = 2 * 3600;
