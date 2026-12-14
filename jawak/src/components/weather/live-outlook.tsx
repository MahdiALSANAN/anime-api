"use client";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { BestTimePanel } from "@/components/best-time/best-time-panel";
import { ActivityScoreGrid, OutdoorScoreCard } from "@/components/score/score-views";
import { Card, Notice, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useNow, useOutlook } from "@/lib/client/hooks";
import type { LatLon } from "@/lib/geo/types";
import { STALE_AFTER_SECONDS, type Outlook } from "@/lib/outlook";
import { CurrentWeather, DailyForecast, HourlyStrip, WeatherDetails, WeatherMeta } from "./weather-views";

export function OutlookSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
    </div>
  );
}

export function OutlookError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Notice tone="warn" icon="CloudFog">
      <p>{message}</p>
      <p className="mt-1 text-xs opacity-80">لن نعرض أرقاماً تقديرية بدلاً من البيانات الحقيقية.</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline">
          <RefreshCw className="size-3" /> حاول مجدداً
        </button>
      )}
    </Notice>
  );
}

function StaleNotice({ outlook, nowMs }: { outlook: Outlook; nowMs: number | null }) {
  if (nowMs == null) return null;
  const ageSec = nowMs / 1000 - outlook.forecast.current.epoch;
  if (ageSec < STALE_AFTER_SECONDS) return null;
  return (
    <Notice tone="warn" icon="Clock" className="mb-3">
      هذه آخر بيانات متاحة وقد لا تعكس الطقس اللحظي — نحاول التحديث تلقائياً.
    </Notice>
  );
}

/**
 * Weather + JAWAK OUTDOOR SCORE + BEST TIME TO GO for a point, refreshed every 15 minutes while
 * the tab is visible. `initial` comes from server rendering (city pages) so content is indexable.
 */
export function LiveOutlook({
  point,
  label,
  initial,
  sections = ["weather", "score", "best"],
  children,
}: {
  point: LatLon | null | undefined;
  label?: string;
  initial?: Outlook | null;
  sections?: ("weather" | "score" | "best" | "hourly" | "daily" | "details")[];
  children?: (outlook: Outlook) => React.ReactNode;
}) {
  const { outlook, status, error, refresh } = useOutlook(point, initial);
  const nowMs = useNow();
  if (!outlook) {
    if (status === "error") return <OutlookError message={error ?? "تعذر جلب الطقس"} onRetry={refresh} />;
    return <OutlookSkeleton />;
  }
  const general = outlook.scores.find((s) => s.activity === "general");
  const f = outlook.forecast;
  const has = (s: string) => sections.includes(s as never);

  return (
    <div className="space-y-8">
      {status === "error" && <OutlookError message={`${error} — نعرض آخر بيانات تم جلبها.`} onRetry={refresh} />}
      {(has("weather") || has("score")) && (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          {has("weather") && (
            <Card className="p-4 sm:p-6" aria-labelledby="now-weather">
              <h2 id="now-weather" className="sr-only">
                الطقس الآن
              </h2>
              <StaleNotice outlook={outlook} nowMs={nowMs} />
              <CurrentWeather forecast={f} label={label} />
              <div className="mt-5">
                <WeatherDetails forecast={f} />
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <WeatherMeta forecast={f} nowMs={nowMs} />
                <button onClick={refresh} disabled={status === "loading"} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-ink" aria-label="تحديث بيانات الطقس">
                  <RefreshCw className={status === "loading" ? "size-3.5 animate-spin" : "size-3.5"} /> تحديث
                </button>
              </div>
            </Card>
          )}
          {has("score") && general && (
            <Card className="p-4 sm:p-6">
              <h2 className="sr-only">تقييم جوّك للطلعة</h2>
              <OutdoorScoreCard score={general} />
              <SuitableActivities outlook={outlook} />
            </Card>
          )}
        </div>
      )}

      {has("score") && (
        <section aria-labelledby="activities-title">
          <SectionHeader id="activities-title" title="الأنشطة المناسبة الآن" icon="Activity" subtitle="تقييم كل نشاط من 100 حسب الطقس الفعلي" action={<Link href="/outdoor-score" className="text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300">التفاصيل</Link>} />
          <ActivityScoreGrid outlook={outlook} />
        </section>
      )}

      {has("best") && (
        <section aria-labelledby="best-title">
          <SectionHeader id="best-title" title="أفضل أوقات الخروج" icon="Clock" subtitle="محسوبة من توقعات الطقس الفعلية للساعات القادمة" action={<Link href="/best-time" className="text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300">المزيد</Link>} />
          <Card className="p-4 sm:p-6">
            <BestTimePanel outlook={outlook} />
          </Card>
        </section>
      )}

      {has("hourly") && (
        <section aria-labelledby="hourly-title">
          <SectionHeader id="hourly-title" title="الـ24 ساعة القادمة" icon="Clock" />
          <Card className="p-4">
            <HourlyStrip forecast={f} nowEpoch={nowMs ? nowMs / 1000 : outlook.nowEpoch} />
          </Card>
        </section>
      )}
      {has("daily") && (
        <section aria-labelledby="daily-title">
          <SectionHeader id="daily-title" title="توقعات 7 أيام" icon="Calendar" />
          <Card className="px-4 py-2">
            <DailyForecast forecast={f} />
          </Card>
        </section>
      )}
      {has("details") && <WeatherDetails forecast={f} />}
      {children?.(outlook)}
    </div>
  );
}

function SuitableActivities({ outlook }: { outlook: Outlook }) {
  const good = outlook.scores.filter((s) => s.activity !== "general" && s.score >= 65).sort((a, b) => b.score - a.score);
  const names = Object.fromEntries(outlook.rules.map((r) => [r.id, r.nameAr]));
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="text-xs font-semibold text-muted">الأنشطة المناسبة الآن</p>
      <p className="mt-1 text-sm text-ink">{good.length ? good.slice(0, 5).map((s) => names[s.activity]).join("، ") : "لا يوجد نشاط خارجي مناسب بدرجة جيدة حالياً — راجع أفضل الأوقات."}</p>
    </div>
  );
}
