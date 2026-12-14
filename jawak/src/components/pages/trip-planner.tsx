"use client";
import { CalendarDays, Navigation, Save } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CitySelect, Field, inputCls, Segmented } from "@/components/forms/fields";
import { useUserLocation } from "@/components/location/location-store";
import { PlaceCard } from "@/components/places/place-card";
import { saveTrip, tripInputSchema, type SavedTripInput } from "@/components/trips/trips-store";
import { Badge, Button, Card, Notice, ScoreDisclaimer } from "@/components/ui/primitives";
import { WeatherIcon } from "@/components/weather/weather-icon";
import { formatTemp } from "@/lib/format";
import { cityKey, getCapital, getCityByKey } from "@/lib/geo/data";
import { formatDistanceAr } from "@/lib/geo/distance";
import { TRIP_TYPES, type TripPlan } from "@/lib/trip/plan";

type Resp = { ok: boolean; error?: string; plan?: TripPlan; placesAvailable?: boolean; weatherAvailable?: boolean };

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayTitle(date: string) {
  return new Intl.DateTimeFormat("ar-u-nu-latn-ca-gregory", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(Date.parse(`${date}T12:00:00Z`));
}

export function TripPlanner() {
  const sp = useSearchParams();
  const loc = useUserLocation();
  const fromUrl = tripInputSchema.safeParse({
    ...Object.fromEntries(sp.entries()),
    days: Number(sp.get("days") ?? 1),
    people: Number(sp.get("people") ?? 2),
  });
  const initial: SavedTripInput = fromUrl.success
    ? fromUrl.data
    : { origin: cityKey(getCapital("saudi")!), destination: "saudi/khobar", date: todayLocal(), startTime: "08:00", durationType: "day", days: 1, tripType: "beach", people: 2, budget: "any" };
  const [f, setF] = useState<SavedTripInput>(initial);
  const [state, setState] = useState<{ loading: boolean; data: Resp | null }>({ loading: false, data: null });
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const autoRan = useRef(false);
  const set = <K extends keyof SavedTripInput>(k: K, v: SavedTripInput[K]) => setF((s) => ({ ...s, [k]: v }));

  // Until the user picks an origin, default it to their saved city (derived, not copied into state).
  const [originTouched, setOriginTouched] = useState(fromUrl.success);
  const effective: SavedTripInput = !originTouched && loc ? { ...f, origin: `${loc.country}/${loc.city}` } : f;

  async function plan(input: SavedTripInput) {
    setState({ loading: true, data: null });
    setSavedMsg(null);
    try {
      const res = await fetch("/api/trip/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      setState({ loading: false, data: (await res.json()) as Resp });
    } catch {
      setState({ loading: false, data: { ok: false, error: "تعذر الاتصال بالخادم" } });
    }
  }

  useEffect(() => {
    if (fromUrl.success && !autoRan.current) {
      autoRan.current = true;
      void plan(fromUrl.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const p = state.data?.plan;
  const dest = getCityByKey(f.destination);
  const origin = getCityByKey(effective.origin);

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card className="h-fit p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void plan(effective);
          }}
          className="space-y-4"
        >
          <Field label="مدينة الانطلاق">
            <CitySelect value={effective.origin} onChange={(v) => { setOriginTouched(true); set("origin", v); }} />
          </Field>
          <Field label="الوجهة">
            <CitySelect value={f.destination} onChange={(v) => set("destination", v)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="التاريخ">
              <input type="date" className={inputCls} value={f.date} min={todayLocal()} onChange={(e) => set("date", e.target.value)} required />
            </Field>
            <Field label="وقت الانطلاق">
              <input type="time" className={inputCls} value={f.startTime} onChange={(e) => set("startTime", e.target.value)} required />
            </Field>
          </div>
          <Field label="مدة الرحلة">
            <Segmented label="المدة" value={f.durationType} onChange={(v) => setF((s) => ({ ...s, durationType: v, days: v === "day" ? 1 : v === "weekend" ? 2 : Math.max(3, s.days) }))} options={[{ value: "day", label: "يوم واحد" }, { value: "weekend", label: "نهاية الأسبوع" }, { value: "multi", label: "عدة أيام" }]} />
            {f.durationType === "multi" && (
              <input type="number" min={2} max={7} value={f.days} onChange={(e) => set("days", Math.max(2, Math.min(7, Number(e.target.value) || 3)))} className={`${inputCls} mt-2`} aria-label="عدد الأيام" />
            )}
          </Field>
          <Field label="نوع الرحلة">
            <select className={inputCls} value={f.tripType} onChange={(e) => set("tripType", e.target.value as SavedTripInput["tripType"])}>
              {TRIP_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.labelAr}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="عدد الأشخاص">
              <input type="number" min={1} max={50} className={inputCls} value={f.people} onChange={(e) => set("people", Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
            </Field>
            <Field label="الميزانية">
              <select className={inputCls} value={f.budget} onChange={(e) => set("budget", e.target.value as SavedTripInput["budget"])}>
                <option value="any">أي</option>
                <option value="low">اقتصادية</option>
                <option value="medium">متوسطة</option>
                <option value="high">مرتفعة</option>
              </select>
            </Field>
          </div>
          <Button type="submit" className="w-full" disabled={state.loading}>
            <CalendarDays className="size-4" /> {state.loading ? "نخطط رحلتك…" : "خطط طلعتي"}
          </Button>
        </form>
      </Card>

      <div className="space-y-4">
        {!state.data && !state.loading && (
          <Notice icon="Route">نخطط رحلتك من توقعات الطقس الحقيقية للوجهة وأماكن حقيقية من مزود البيانات. لا نعرض أوقات وصول تقديرية إلا إذا حُسبت عبر خدمة المسارات.</Notice>
        )}
        {state.loading && <div className="skeleton h-96 rounded-[var(--radius-card)]" />}
        {state.data && !state.data.ok && <Notice tone="warn" icon="AlertTriangle">{state.data.error}</Notice>}
        {p && (
          <>
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-ink">
                    {origin?.nameAr} ← {dest?.nameAr}
                  </h2>
                  <p className="num text-sm text-muted">
                    {p.drive ? `القيادة: ${Math.round(p.drive.durationSeconds / 60)} دقيقة${p.drive.distanceKm != null ? ` · ${formatDistanceAr(p.drive.distanceKm)}` : ""}` : p.distanceKm > 0 ? `المسافة المباشرة: ${formatDistanceAr(p.distanceKm)} (المسافة على الطريق أطول)` : "داخل المدينة نفسها"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    await saveTrip(`${origin?.nameAr} ← ${dest?.nameAr} (${f.date})`, effective);
                    setSavedMsg("حُفظت الرحلة. تجدها في صفحة «رحلاتي».");
                  }}
                >
                  <Save className="size-4" /> حفظ الرحلة
                </Button>
              </div>
              <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-sm text-navy-700 dark:bg-navy-800 dark:text-sky-100">{p.departureAdviceAr}</p>
              {savedMsg && (
                <p className="mt-2 text-sm text-teal-600">
                  {savedMsg}{" "}
                  <Link href="/trips" className="underline">
                    رحلاتي
                  </Link>
                </p>
              )}
              {!state.data?.weatherAvailable && <Notice tone="warn" className="mt-3">تعذر جلب توقعات الطقس للوجهة، لذا الخطة بدون تحليل الطقس.</Notice>}
              {!state.data?.placesAvailable && <Notice tone="warn" className="mt-3">لم نتمكن من جلب أماكن حقيقية للوجهة حالياً.</Notice>}
              {p.notesAr.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 ps-5 text-sm text-muted">
                  {p.notesAr.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
            </Card>

            {p.days.map((d, i) => (
              <Card key={d.date} className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-ink">
                    اليوم {i + 1}: {dayTitle(d.date)}
                  </h3>
                  {d.weather ? (
                    <span className="num flex items-center gap-2 text-sm text-ink">
                      <WeatherIcon code={d.weather.weatherCode} className="size-5" />
                      {formatTemp(d.weather.tempMin)} – {formatTemp(d.weather.tempMax)}
                      {d.weather.precipitationProbabilityMax != null && d.weather.precipitationProbabilityMax >= 20 && <Badge tone="warn">أمطار {Math.round(d.weather.precipitationProbabilityMax)}%</Badge>}
                    </span>
                  ) : (
                    <Badge>التوقعات غير متاحة لهذا التاريخ بعد</Badge>
                  )}
                </div>
                {d.outdoorOk === false && <Notice tone="warn" className="mb-3">الطقس المتوقع غير مناسب للأنشطة الخارجية في هذا اليوم.</Notice>}
                <ol className="space-y-3">
                  {d.stops.map((s, j) => (
                    <li key={j} className="grid gap-3 sm:grid-cols-[72px_1fr]">
                      <div>
                        <p className="num font-bold text-ink">{s.time}</p>
                        <p className="text-xs text-muted">{s.labelAr}</p>
                      </div>
                      {s.place ? <PlaceCard place={s.place} compact /> : <p className="text-sm text-muted">{s.noteAr}</p>}
                    </li>
                  ))}
                </ol>
                {d.directionsUrl && (
                  <a href={d.directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300">
                    <Navigation className="size-4" /> افتح مسار اليوم في خرائط Google
                  </a>
                )}
              </Card>
            ))}

            {p.lodging.length > 0 && (
              <Card className="p-5">
                <h3 className="mb-3 font-bold text-ink">خيارات إقامة</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {p.lodging.map((pl) => (
                    <PlaceCard key={pl.id} place={pl} compact />
                  ))}
                </div>
              </Card>
            )}
            <p className="text-xs text-muted">المصادر: {p.attribution.map((a) => a.name).join("، ")}</p>
            <ScoreDisclaimer />
          </>
        )}
      </div>
    </div>
  );
}
