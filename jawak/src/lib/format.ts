/**
 * Arabic formatting with Latin digits and the Gregorian calendar
 * (ar-SA defaults to the Hijri calendar and Arabic-Indic digits).
 */
const LOCALE = "ar-u-nu-latn-ca-gregory";

const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(timeZone: string, opts: Intl.DateTimeFormatOptions) {
  const key = timeZone + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALE, { timeZone, ...opts });
    cache.set(key, f);
  }
  return f;
}

export function formatTime(epochSec: number, timeZone: string): string {
  return dtf(timeZone, { hour: "numeric", minute: "2-digit" }).format(epochSec * 1000);
}

export function formatHour(epochSec: number, timeZone: string): string {
  return dtf(timeZone, { hour: "numeric" }).format(epochSec * 1000);
}

export function formatWeekday(epochSec: number, timeZone: string): string {
  return dtf(timeZone, { weekday: "long" }).format(epochSec * 1000);
}

export function formatShortDate(epochSec: number, timeZone: string): string {
  return dtf(timeZone, { day: "numeric", month: "long" }).format(epochSec * 1000);
}

export function formatDateTime(epochSec: number, timeZone: string): string {
  return dtf(timeZone, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(
    epochSec * 1000,
  );
}

export function formatTimeRange(startSec: number, endSec: number, timeZone: string): string {
  return `${formatTime(startSec, timeZone)} – ${formatTime(endSec, timeZone)}`;
}

export function formatTemp(v: number | null | undefined): string {
  return v == null ? "—" : `${Math.round(v)}°`;
}

export function formatNumber(v: number | null | undefined, digits = 0, unit = ""): string {
  if (v == null) return "—";
  const n = Math.round(v * 10 ** digits) / 10 ** digits;
  return unit ? `${n} ${unit}` : String(n);
}

/** "قبل 5 دقائق" style relative time. */
export function relativeAgoAr(fromMs: number, nowMs: number): string {
  const min = Math.max(0, Math.round((nowMs - fromMs) / 60000));
  if (min < 1) return "الآن";
  if (min === 1) return "قبل دقيقة";
  if (min === 2) return "قبل دقيقتين";
  if (min < 11) return `قبل ${min} دقائق`;
  if (min < 60) return `قبل ${min} دقيقة`;
  const h = Math.round(min / 60);
  if (h === 1) return "قبل ساعة";
  if (h === 2) return "قبل ساعتين";
  if (h < 11) return `قبل ${h} ساعات`;
  return `قبل ${h} ساعة`;
}
