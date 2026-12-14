import clsx from "clsx";
import { Droplets, Eye, Gauge, Sun, Sunrise, Sunset, Thermometer, Waves, Wind } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/primitives";
import { formatHour, formatNumber, formatShortDate, formatTemp, formatTime, formatWeekday } from "@/lib/format";
import { aqiLevelAr, describeWeatherCode, dustLevelAr, uvLevelAr, windDirectionAr } from "@/lib/weather/codes";
import type { Forecast } from "@/lib/weather/types";
import { WeatherIcon } from "./weather-icon";

/** Current conditions headline. */
export function CurrentWeather({ forecast, label, compact = false }: { forecast: Forecast; label?: string; compact?: boolean }) {
  const c = forecast.current;
  const today = forecast.daily[0];
  const tz = forecast.location.timezone;
  return (
    <div className="flex items-center gap-4">
      <WeatherIcon code={c.weatherCode} isDay={c.isDay} className={compact ? "size-12" : "size-16 sm:size-20"} />
      <div className="min-w-0">
        {label && <p className="truncate text-sm text-muted">{label}</p>}
        <p className={clsx("num font-bold leading-none text-ink", compact ? "text-4xl" : "text-5xl sm:text-6xl")}>{formatTemp(c.temperature)}</p>
        <p className="mt-1 text-sm text-ink">
          {describeWeatherCode(c.weatherCode).ar}
          {c.apparentTemperature != null && <span className="text-muted"> · الإحساس {formatTemp(c.apparentTemperature)}</span>}
        </p>
        {today && (
          <p className="num mt-0.5 text-xs text-muted">
            العظمى {formatTemp(today.tempMax)} · الصغرى {formatTemp(today.tempMin)}
            {today.sunset != null && <> · الغروب {formatTime(today.sunset, tz)}</>}
          </p>
        )}
      </div>
    </div>
  );
}

function Detail({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </p>
      <p className="num mt-0.5 font-semibold text-ink">{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

/** Humidity, wind, UV, visibility, dust/AQI, waves — only what the provider actually returned. */
export function WeatherDetails({ forecast }: { forecast: Forecast }) {
  const c = forecast.current;
  const aq = forecast.airQuality;
  const nowHour = forecast.hourly.find((h) => h.epoch >= c.epoch - 3600);
  const tz = forecast.location.timezone;
  const today = forecast.daily[0];
  const aqi = aqiLevelAr(aq?.usAqi);
  const items: ReactNode[] = [
    <Detail key="h" icon={<Droplets className="size-3.5" />} label="الرطوبة" value={formatNumber(c.humidity, 0, "%")} />,
    <Detail
      key="w"
      icon={<Wind className="size-3.5" />}
      label="الرياح"
      value={formatNumber(c.windSpeed, 0, "كم/س")}
      hint={c.windDirection != null ? `${windDirectionAr(c.windDirection)}${c.windGusts != null ? ` · هبات ${Math.round(c.windGusts)}` : ""}` : undefined}
    />,
    <Detail key="uv" icon={<Sun className="size-3.5" />} label="الأشعة فوق البنفسجية" value={formatNumber(c.uvIndex, 0)} hint={c.uvIndex != null ? uvLevelAr(c.uvIndex) : undefined} />,
    <Detail key="v" icon={<Eye className="size-3.5" />} label="مدى الرؤية" value={c.visibility != null ? formatNumber(c.visibility / 1000, 1, "كم") : "—"} />,
    <Detail key="p" icon={<Thermometer className="size-3.5" />} label="احتمال الأمطار اليوم" value={formatNumber(today?.precipitationProbabilityMax, 0, "%")} />,
  ];
  if (aq) {
    items.push(<Detail key="aqi" icon={<Gauge className="size-3.5" />} label="جودة الهواء (AQI)" value={formatNumber(aq.usAqi, 0)} hint={aqi.label} />);
    items.push(<Detail key="dust" icon={<Wind className="size-3.5" />} label="الغبار" value={formatNumber(aq.dust, 0, "µg/m³")} hint={dustLevelAr(aq.dust)} />);
  }
  if (forecast.marineAvailable && nowHour?.waveHeight != null) {
    items.push(<Detail key="wave" icon={<Waves className="size-3.5" />} label="ارتفاع الموج" value={formatNumber(nowHour.waveHeight, 1, "م")} />);
  }
  if (today?.sunrise != null && today.sunset != null) {
    items.push(<Detail key="sr" icon={<Sunrise className="size-3.5" />} label="الشروق" value={formatTime(today.sunrise, tz)} />);
    items.push(<Detail key="ss" icon={<Sunset className="size-3.5" />} label="الغروب" value={formatTime(today.sunset, tz)} />);
  }
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items}</div>;
}

/** Next 24 hours. */
export function HourlyStrip({ forecast, nowEpoch, hours = 24 }: { forecast: Forecast; nowEpoch: number; hours?: number }) {
  const tz = forecast.location.timezone;
  const start = Math.max(0, forecast.hourly.findIndex((h) => h.epoch + 3600 > nowEpoch));
  const list = forecast.hourly.slice(start, start + hours);
  if (!list.length) return <p className="text-sm text-muted">لا تتوفر توقعات بالساعة حالياً.</p>;
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="list" aria-label="توقعات الساعات القادمة">
      {list.map((h, i) => (
        <div key={h.epoch} role="listitem" className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl bg-surface-2 py-2.5 text-center">
          <span className="num text-xs text-muted">{i === 0 ? "الآن" : formatHour(h.epoch, tz)}</span>
          <WeatherIcon code={h.weatherCode} isDay={h.isDay} className="size-6" />
          <span className="num text-sm font-semibold text-ink">{formatTemp(h.temperature)}</span>
          <span className={clsx("num text-[11px]", (h.precipitationProbability ?? 0) >= 30 ? "text-sky-600 dark:text-sky-300" : "text-muted")}>
            {h.precipitationProbability != null ? `${Math.round(h.precipitationProbability)}%` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

/** 7-day forecast. */
export function DailyForecast({ forecast, days = 7 }: { forecast: Forecast; days?: number }) {
  const tz = forecast.location.timezone;
  const list = forecast.daily.slice(0, days);
  const temps = list.flatMap((d) => [d.tempMin, d.tempMax]).filter((v): v is number => v != null);
  const lo = Math.min(...temps);
  const hi = Math.max(...temps);
  const span = Math.max(1, hi - lo);
  // Daily epochs are local midnight; format at noon to avoid any offset ambiguity.
  return (
    <ul className="divide-y divide-line">
      {list.map((d, i) => (
        <li key={d.date} className="flex items-center gap-3 py-2.5">
          <div className="w-24 shrink-0">
            <p className="text-sm font-medium text-ink">{i === 0 ? "اليوم" : i === 1 ? "غداً" : formatWeekday(d.epoch + 43200, tz)}</p>
            <p className="num text-xs text-muted">{formatShortDate(d.epoch + 43200, tz)}</p>
          </div>
          <WeatherIcon code={d.weatherCode} className="size-6 shrink-0" />
          <span className="num w-10 shrink-0 text-xs text-sky-600 dark:text-sky-300">
            {d.precipitationProbabilityMax != null && d.precipitationProbabilityMax >= 10 ? `${Math.round(d.precipitationProbabilityMax)}%` : ""}
          </span>
          <span className="num w-8 shrink-0 text-end text-sm text-muted">{formatTemp(d.tempMin)}</span>
          <div className="relative h-1.5 flex-1 rounded-full bg-surface-2" aria-hidden="true">
            {d.tempMin != null && d.tempMax != null && (
              <div
                className="absolute inset-y-0 rounded-full bg-gradient-to-l from-coral-500 via-sun-400 to-sky-400"
                style={{ insetInlineStart: `${((d.tempMin - lo) / span) * 100}%`, width: `${Math.max(4, ((d.tempMax - d.tempMin) / span) * 100)}%` }}
              />
            )}
          </div>
          <span className="num w-8 shrink-0 text-sm font-semibold text-ink">{formatTemp(d.tempMax)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Source, update time and non-fatal provider warnings. */
export function WeatherMeta({ forecast, nowMs }: { forecast: Forecast; nowMs: number | null }) {
  const tz = forecast.location.timezone;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span className="num">آخر تحديث للرصد: {formatTime(forecast.current.epoch, tz)}</span>
      {nowMs != null && <span>· جُلبت البيانات {relativeAgo(forecast.meta.fetchedAt, nowMs)}</span>}
      <span>
        · المصدر:{" "}
        {forecast.meta.attribution.map((a, i) => (
          <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">
            {i > 0 && "، "}
            {a.name}
          </a>
        ))}
      </span>
    </div>
  );
}

function relativeAgo(fromMs: number, nowMs: number) {
  const m = Math.max(0, Math.round((nowMs - fromMs) / 60000));
  if (m < 1) return "الآن";
  if (m < 60) return `قبل ${m} د`;
  return `قبل ${Math.round(m / 60)} س`;
}

export function WeatherCardShell({ children, className }: { children: ReactNode; className?: string }) {
  return <Card className={clsx("p-4 sm:p-6", className)}>{children}</Card>;
}
