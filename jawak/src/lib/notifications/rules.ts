import { bestWindowsForDate } from "@/lib/scoring/best-time";
import { conditionsAt, currentHourIndex, localHour } from "@/lib/scoring/engine";
import type { ActivityRule } from "@/lib/scoring/types";
import type { Forecast } from "@/lib/weather/types";

/**
 * Notification candidates derived from JAWAK's own analysis. They are explicitly labelled as
 * JAWAK analysis — never presented as official weather warnings — and are only delivered to
 * users who opted in (notification_subscriptions.consent = true).
 */
export interface NotificationCandidate {
  kind: "tomorrow_good" | "evening_cooler" | "rain_expected" | "activity_good" | "trip_upcoming";
  titleAr: string;
  bodyAr: string;
  /** de-duplication key (one per kind per city per day) */
  dedupeKey: string;
}

export const ANALYSIS_NOTE_AR = "تحليل جوّك الاسترشادي وليس تنبيهاً رسمياً.";

export function evaluateNotifications(
  f: Forecast,
  rules: ActivityRule[],
  nowEpoch: number,
  ctx: { cityKey: string; cityNameAr: string; preferredActivities: string[] },
): NotificationCandidate[] {
  const out: NotificationCandidate[] = [];
  const off = f.location.utcOffsetSeconds;
  const today = new Date((nowEpoch + off) * 1000).toISOString().slice(0, 10);
  const tomorrow = new Date((nowEpoch + off + 86400) * 1000).toISOString().slice(0, 10);
  const general = rules.find((r) => r.id === "general");

  if (general) {
    const t = bestWindowsForDate(f, general, tomorrow, 7, 22, 1);
    const w = t?.windows[0];
    if (w && w.avgScore >= 75) {
      out.push({
        kind: "tomorrow_good",
        titleAr: `غداً الجو مناسب للطلعات في ${ctx.cityNameAr}`,
        bodyAr: `أفضل فترة متوقعة تبدأ الساعة ${localHour(w.startEpoch, off)}:00 بتقييم ${w.avgScore}/100. ${ANALYSIS_NOTE_AR}`,
        dedupeKey: `tomorrow_good:${ctx.cityKey}:${tomorrow}`,
      });
    }
  }

  const idx = currentHourIndex(f, nowEpoch);
  const cond = conditionsAt(f, idx, true);
  if ((cond.rainChanceNext24h ?? 0) >= 60) {
    out.push({
      kind: "rain_expected",
      titleAr: `أمطار محتملة في ${ctx.cityNameAr}`,
      bodyAr: `احتمال هطول يصل إلى ${Math.round(cond.rainChanceNext24h!)}% خلال 24 ساعة. ${ANALYSIS_NOTE_AR} تابع الجهات الرسمية للتحذيرات.`,
      dedupeKey: `rain:${ctx.cityKey}:${today}`,
    });
  }

  const nowApparent = f.current.apparentTemperature;
  const evening = f.hourly.find((h) => h.epoch > nowEpoch && localHour(h.epoch, off) === 19);
  if (nowApparent != null && nowApparent >= 35 && evening?.apparentTemperature != null && nowApparent - evening.apparentTemperature >= 6) {
    out.push({
      kind: "evening_cooler",
      titleAr: "انخفاض الحرارة مساءً",
      bodyAr: `الحرارة المحسوسة الآن ${Math.round(nowApparent)}° ومتوقع أن تنخفض إلى نحو ${Math.round(evening.apparentTemperature)}° الساعة 7 مساءً في ${ctx.cityNameAr}.`,
      dedupeKey: `evening:${ctx.cityKey}:${today}`,
    });
  }

  for (const act of ctx.preferredActivities.slice(0, 3)) {
    const rule = rules.find((r) => r.id === act);
    if (!rule || rule.id === "general") continue;
    const t = bestWindowsForDate(f, rule, tomorrow, 7, 22, 1);
    const w = t?.windows[0];
    if (w && w.avgScore >= 80) {
      out.push({
        kind: "activity_good",
        titleAr: `${rule.nameAr}: غداً مناسب`,
        bodyAr: `نشاطك المفضل مناسب غداً في ${ctx.cityNameAr} بتقييم ${w.avgScore}/100. ${ANALYSIS_NOTE_AR}`,
        dedupeKey: `activity:${act}:${ctx.cityKey}:${tomorrow}`,
      });
    }
  }
  return out;
}
