"use client";
import clsx from "clsx";
import { useState } from "react";
import { LEVEL_STYLE } from "@/components/score/score-views";
import { Icon } from "@/components/ui/icon";
import { ScoreDisclaimer } from "@/components/ui/primitives";
import { WeatherIcon } from "@/components/weather/weather-icon";
import { formatHour, formatTemp, formatTimeRange, formatWeekday } from "@/lib/format";
import type { Outlook } from "@/lib/outlook";
import type { ActivityId } from "@/lib/scoring/types";

function dayLabel(epoch: number, nowEpoch: number, off: number, tz: string) {
  const d = (e: number) => new Date((e + off) * 1000).toISOString().slice(0, 10);
  if (d(epoch) === d(nowEpoch)) return "اليوم";
  if (d(epoch) === d(nowEpoch + 86400)) return "غداً";
  return formatWeekday(epoch, tz);
}

/** JAWAK BEST TIME TO GO — real windows from the forecast + moment comparison. */
export function BestTimePanel({ outlook, initial = "general", activities }: { outlook: Outlook; initial?: ActivityId; activities?: ActivityId[] }) {
  const [active, setActive] = useState<ActivityId>(initial);
  const tz = outlook.forecast.location.timezone;
  const off = outlook.forecast.location.utcOffsetSeconds;
  const rules = activities ? outlook.rules.filter((r) => activities.includes(r.id as ActivityId)) : outlook.rules;
  const best = outlook.best.find((b) => b.activity === active);
  const moments = outlook.moments[active] ?? [];
  const rule = outlook.rules.find((r) => r.id === active);

  return (
    <div>
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="اختر النشاط">
        {rules.map((r) => (
          <button
            key={r.id}
            role="tab"
            aria-selected={r.id === active}
            onClick={() => setActive(r.id as ActivityId)}
            className={clsx(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
              r.id === active ? "border-navy-800 bg-navy-800 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-navy-950" : "border-line bg-surface text-ink hover:bg-surface-2",
            )}
          >
            <Icon name={r.icon} className="size-4" />
            {r.nameAr}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted">أفضل الأوقات خلال الـ48 ساعة القادمة</h3>
          {best && best.windows.length ? (
            <ol className="space-y-2">
              {best.windows.map((w, i) => {
                const st = LEVEL_STYLE[w.level];
                return (
                  <li key={w.startEpoch} className={clsx("flex items-center justify-between gap-3 rounded-xl px-3 py-3", i === 0 ? st.bg : "bg-surface-2")}>
                    <div>
                      <p className="text-xs text-muted">{i === 0 ? "الأفضل" : `خيار ${i + 1}`} · {dayLabel(w.startEpoch, outlook.nowEpoch, off, tz)}</p>
                      <p className="num font-semibold text-ink">{formatTimeRange(w.startEpoch, w.endEpoch, tz)}</p>
                    </div>
                    <div className="text-end">
                      <p className={clsx("num text-xl font-bold", st.text)}>{w.avgScore}</p>
                      <p className={clsx("text-xs", st.text)}>{w.labelAr}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="rounded-xl bg-surface-2 px-3 py-3 text-sm text-ink">
              {best?.noWindowReasonAr ?? "لا توجد فترة مناسبة في التوقعات الحالية."}
            </p>
          )}
          {rule?.horizonNoteAr && <p className="mt-2 text-xs text-muted">{rule.horizonNoteAr}</p>}

          {best && best.slots.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-semibold text-muted">التقييم بالساعة</h3>
              <div className="no-scrollbar flex h-24 items-end gap-0.5 overflow-x-auto" aria-hidden="true">
                {best.slots.map((s) => (
                  <div key={s.epoch} className="flex w-3.5 shrink-0 flex-col items-center justify-end">
                    <div
                      className={clsx("w-full rounded-t", s.score >= 80 ? "bg-teal-400" : s.score >= 65 ? "bg-sky-400" : s.score >= 50 ? "bg-sun-400" : s.score >= 35 ? "bg-orange-400" : "bg-coral-500")}
                      style={{ height: `${Math.max(6, s.score)}%` }}
                      title={`${formatHour(s.epoch, tz)}: ${s.score}`}
                    />
                  </div>
                ))}
              </div>
              <div className="num mt-1 flex justify-between text-[11px] text-muted">
                <span>الآن</span>
                <span>بعد {best.slots.length} ساعة</span>
              </div>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted">مقارنة سريعة</h3>
          <ul className="space-y-2">
            {moments.map((m) => {
              const st = LEVEL_STYLE[m.score.level];
              return (
                <li key={m.key} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <WeatherIcon code={m.weatherCode} className="size-6 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{m.labelAr}</p>
                    <p className="num text-xs text-muted">
                      {m.key === "now" ? "" : `${formatHour(m.epoch, tz)} · `}
                      {formatTemp(m.temperature)}
                      {m.apparentTemperature != null && ` (الإحساس ${formatTemp(m.apparentTemperature)})`}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className={clsx("num font-bold", st.text)}>{m.score.score}</p>
                    <p className={clsx("text-[11px]", st.text)}>{m.score.labelAr}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <ScoreDisclaimer className="mt-4" />
    </div>
  );
}
