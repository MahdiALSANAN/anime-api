"use client";
import { useState } from "react";
import { CitySelect, Field, inputCls, Segmented } from "@/components/forms/fields";
import { useUserLocation } from "@/components/location/location-store";
import { PlaceCard, ProviderAttribution } from "@/components/places/place-card";
import { Button, Card, Notice, ScoreDisclaimer } from "@/components/ui/primitives";
import { cityKey, getCapital, getCityByKey } from "@/lib/geo/data";
import { GROUPS } from "@/lib/places/categories";
import type { Place } from "@/lib/places/types";
import type { ActivityScore } from "@/lib/scoring/types";

type Resp = {
  ok: boolean;
  error?: string;
  suggestions?: { place: Place; score: number; reasonsAr: string[] }[];
  weather?: { general: ActivityScore | null; temperature: number | null } | null;
  attribution?: { name: string; url: string } | null;
};

export function SuggestForm() {
  const loc = useUserLocation();
  const [useMine, setUseMine] = useState(true);
  const [city, setCity] = useState(cityKey(getCapital("saudi")!));
  const [group, setGroup] = useState<"solo" | "family" | "friends">("family");
  const [people, setPeople] = useState(4);
  const [budget, setBudget] = useState<"any" | "free" | "low" | "medium" | "high">("any");
  const [interest, setInterest] = useState("any");
  const [maxKm, setMaxKm] = useState(25);
  const [hours, setHours] = useState(3);
  const [setting, setSetting] = useState<"any" | "indoor" | "outdoor">("any");
  const [state, setState] = useState<{ loading: boolean; data: Resp | null }>({ loading: false, data: null });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const point = useMine && loc ? loc : getCityByKey(city);
    if (!point) return;
    setState({ loading: true, data: null });
    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: point.lat, lon: point.lon, group, people, budget, interest, maxKm, hours, setting }),
      });
      setState({ loading: false, data: (await res.json()) as Resp });
    } catch {
      setState({ loading: false, data: { ok: false, error: "تعذر الاتصال بالخادم" } });
    }
  }

  const d = state.data;
  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card className="h-fit p-5">
        <form onSubmit={submit} className="space-y-4">
          <Field label="الموقع">
            {loc ? (
              <Segmented label="الموقع" value={useMine ? "mine" : "city"} onChange={(v) => setUseMine(v === "mine")} options={[{ value: "mine", label: `موقعي (${loc.label ?? "الحالي"})` }, { value: "city", label: "مدينة أخرى" }]} />
            ) : null}
            {(!loc || !useMine) && (
              <div className="mt-2">
                <CitySelect value={city} onChange={setCity} />
              </div>
            )}
          </Field>
          <Field label="مع من؟">
            <Segmented label="مع من" value={group} onChange={setGroup} options={[{ value: "solo", label: "بمفردي" }, { value: "family", label: "عائلة" }, { value: "friends", label: "أصدقاء" }]} />
          </Field>
          <Field label="عدد الأشخاص">
            <input type="number" min={1} max={50} value={people} onChange={(e) => setPeople(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className={inputCls} />
          </Field>
          <Field label="الميزانية" hint="تعتمد على مستوى الأسعار الذي يقدمه مزود البيانات إن توفر">
            <Segmented label="الميزانية" value={budget} onChange={setBudget} options={[{ value: "any", label: "أي" }, { value: "free", label: "مجاني" }, { value: "low", label: "اقتصادي" }, { value: "medium", label: "متوسط" }, { value: "high", label: "مرتفع" }]} />
          </Field>
          <Field label="نوع النشاط">
            <select value={interest} onChange={(e) => setInterest(e.target.value)} className={inputCls}>
              <option value="any">أي نشاط يناسب الجو</option>
              {GROUPS.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.nameAr}
                </option>
              ))}
            </select>
          </Field>
          <Field label="المسافة المقبولة">
            <Segmented label="المسافة" value={maxKm} onChange={setMaxKm} options={[5, 10, 25, 50, 100].map((v) => ({ value: v, label: `${v} كم` }))} />
          </Field>
          <Field label="الوقت المتاح">
            <Segmented label="الوقت" value={hours} onChange={setHours} options={[{ value: 1, label: "ساعة" }, { value: 2, label: "ساعتان" }, { value: 3, label: "3 ساعات" }, { value: 6, label: "نصف يوم" }, { value: 10, label: "يوم كامل" }]} />
          </Field>
          <Field label="داخلي أم خارجي؟">
            <Segmented label="المكان" value={setting} onChange={setSetting} options={[{ value: "any", label: "حسب الجو" }, { value: "indoor", label: "داخلي" }, { value: "outdoor", label: "خارجي" }]} />
          </Field>
          <Button type="submit" className="w-full" disabled={state.loading}>
            {state.loading ? "نبحث لك…" : "اقترح لي طلعة"}
          </Button>
        </form>
      </Card>

      <div>
        {!d && !state.loading && (
          <Notice icon="Sparkles">
            نختار لك 3 إلى 5 أماكن حقيقية بناءً على الطقس الحالي والمسافة والتقييمات وحالة العمل. لا نخترع أماكن أو معلومات.
          </Notice>
        )}
        {state.loading && <div className="skeleton h-72 rounded-[var(--radius-card)]" />}
        {d && !d.ok && <Notice tone="warn" icon="AlertTriangle">{d.error}</Notice>}
        {d?.ok && d.suggestions && (
          <div className="space-y-4">
            {d.weather?.general && (
              <p className="text-sm text-muted">
                تقييم الجو الآن: <strong className="num text-ink">{d.weather.general.score}/100</strong> ({d.weather.general.labelAr})
              </p>
            )}
            {d.suggestions.length ? (
              d.suggestions.map((s, i) => (
                <Card key={s.place.id} className="grid gap-4 p-3 sm:grid-cols-[260px_1fr]">
                  <PlaceCard place={s.place} compact />
                  <div className="p-2">
                    <p className="text-xs font-semibold text-sky-600 dark:text-sky-300">الاقتراح {i + 1}</p>
                    <h3 className="text-lg font-bold text-ink">{s.place.name}</h3>
                    <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-ink">
                      {s.reasonsAr.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </Card>
              ))
            ) : (
              <Notice tone="warn">لم نجد أماكن حقيقية تطابق كل الشروط. جرّب زيادة المسافة أو تغيير نوع النشاط.</Notice>
            )}
            <ProviderAttribution attribution={d.attribution} />
            <ScoreDisclaimer />
          </div>
        )}
      </div>
    </div>
  );
}
