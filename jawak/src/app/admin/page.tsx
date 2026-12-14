import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, Card, Container, Notice, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { isSupabaseConfigured } from "@/lib/env";
import { CITIES, COUNTRIES, REGIONS } from "@/lib/geo/data";
import { CATEGORIES } from "@/lib/places/categories";
import { placesStatus } from "@/lib/places/service";
import { DEFAULT_RULES } from "@/lib/scoring/rules";
import { getServerSupabase, requireAdmin } from "@/lib/supabase/server";
import { weatherProvidersStatus } from "@/lib/weather/service";
import { setFeedbackStatus, toggleAdSlot } from "./actions";
import { EditorialForm, RuleForm } from "./forms";

export const metadata: Metadata = { title: "لوحة الإدارة", robots: { index: false, follow: false } };

function Status({ ok, label }: { ok: boolean; label: string }) {
  return <Badge tone={ok ? "good" : "warn"}>{label}: {ok ? "مفعّل" : "غير مفعّل"}</Badge>;
}

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

async function Dashboard() {
  // Real server-side authorization: session + admin role verified in the database.
  const admin = await requireAdmin();
  if (!admin) {
    return (
      <Notice tone="warn" icon="ShieldCheck">
        {isSupabaseConfigured() ? (
          <>
            هذه الصفحة للمشرفين فقط. <Link href="/account" className="underline">سجّل الدخول</Link> بحساب له صلاحية المشرف.
          </>
        ) : (
          "لوحة الإدارة تحتاج إعداد Supabase أولاً."
        )}
      </Notice>
    );
  }
  const sb = (await getServerSupabase())!;
  const since = daysAgoIso(7);
  const [views, searches, feedback, logs, rules, ads, editorial] = await Promise.all([
    sb.from("page_views").select("path, views").gte("day", since).order("views", { ascending: false }).limit(200),
    sb.from("search_stats").select("category, city_key, searches").gte("day", since).order("searches", { ascending: false }).limit(20),
    sb.from("user_feedback").select("id, kind, topic, name, email, message, status, created_at").order("created_at", { ascending: false }).limit(30),
    sb.from("app_logs").select("id, level, event, data, created_at").order("created_at", { ascending: false }).limit(40),
    sb.from("activity_rules").select("activity_id, rules, enabled"),
    sb.from("ad_slots").select("id, label_ar, adsense_slot_id, enabled").order("id"),
    sb.from("editorial_content").select("id, kind, key, title_ar, status, updated_at").order("updated_at", { ascending: false }).limit(20),
  ]);

  const byPath = new Map<string, number>();
  for (const v of views.data ?? []) byPath.set(v.path, (byPath.get(v.path) ?? 0) + v.views);
  const topPages = [...byPath.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const totalViews = [...byPath.values()].reduce((a, b) => a + b, 0);
  const wx = weatherProvidersStatus();
  const pl = placesStatus();

  return (
    <div className="space-y-10">
      <p className="text-sm text-muted">مرحباً {admin.email}</p>

      <section>
        <SectionHeader title="الإحصائيات (آخر 7 أيام)" icon="Activity" />
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <p className="text-sm text-muted">المشاهدات</p>
            <p className="num text-3xl font-bold text-ink">{totalViews.toLocaleString("en")}</p>
          </Card>
          <Card className="p-5 md:col-span-2">
            <p className="mb-2 text-sm text-muted">أكثر الصفحات زيارة</p>
            <ul className="num space-y-1 text-sm">
              {topPages.map(([p, n]) => (
                <li key={p} className="flex justify-between gap-2">
                  <span dir="ltr" className="truncate">{p}</span>
                  <span>{n}</span>
                </li>
              ))}
              {!topPages.length && <li className="text-muted">لا توجد بيانات بعد.</li>}
            </ul>
          </Card>
        </div>
        <Card className="mt-4 p-5">
          <p className="mb-2 text-sm text-muted">أكثر عمليات البحث (تصنيف / مدينة)</p>
          <ul className="num grid gap-1 text-sm sm:grid-cols-2">
            {(searches.data ?? []).map((s, i) => (
              <li key={i}>{s.category || "—"} · {s.city_key || "—"}: {s.searches}</li>
            ))}
            {!searches.data?.length && <li className="text-muted">لا توجد بيانات بعد.</li>}
          </ul>
        </Card>
      </section>

      <section>
        <SectionHeader title="حالة الخدمات" icon="Gauge" />
        <Card className="flex flex-wrap gap-2 p-5">
          {wx.map((w) => (
            <Status key={w.id} ok={w.configured} label={`الطقس ${w.id}${w.primary ? " (أساسي)" : ""}`} />
          ))}
          <Status ok={Boolean(wx[0].commercialKey)} label="مفتاح Open-Meteo التجاري" />
          <Status ok={pl.google} label={`Google Places (${pl.googleTier})`} />
          <Status ok={pl.geoapify} label="Geoapify (أماكن OpenStreetMap)" />
          <Status ok={pl.osm} label="OpenStreetMap Overpass (احتياطي)" />
          <Status ok={pl.routes} label="Google Routes" />
          <Status ok={Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY)} label="خرائط Google" />
          <Status ok={Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT)} label="AdSense" />
          <Status ok={Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID)} label="Analytics" />
          <Link href="/api/health" className="text-sm text-sky-600 underline">/api/health</Link>
        </Card>
      </section>

      <section>
        <SectionHeader title="قواعد تقييم الطقس" icon="Settings" subtitle="تخصيص أوزان ومنحنيات كل نشاط (JSON يتم التحقق منه قبل الحفظ)" />
        <div className="grid gap-3 lg:grid-cols-2">
          {DEFAULT_RULES.map((r) => {
            const row = rules.data?.find((x) => x.activity_id === r.id);
            return (
              <RuleForm
                key={r.id}
                activity={r.id}
                nameAr={r.nameAr}
                current={row ? JSON.stringify(row.rules, null, 2) : ""}
                enabled={row?.enabled ?? true}
                defaults={JSON.stringify({ factors: r.factors, codeCaps: r.codeCaps, daylight: r.daylight }, null, 2)}
              />
            );
          })}
        </div>
      </section>

      <section>
        <SectionHeader title="الرسائل والملاحظات" icon="Bell" />
        <div className="space-y-2">
          {(feedback.data ?? []).map((f) => (
            <Card key={f.id} className="p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-ink">
                  {f.name ?? "—"} <span dir="ltr" className="font-normal text-muted">{f.email}</span> · {f.topic ?? f.kind}
                </p>
                <form action={setFeedbackStatus} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={f.id} />
                  <select name="status" defaultValue={f.status} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs">
                    <option value="new">جديد</option>
                    <option value="in_progress">قيد المعالجة</option>
                    <option value="done">تم</option>
                    <option value="rejected">مرفوض</option>
                  </select>
                  <button className="rounded-lg bg-surface-2 px-2 py-1 text-xs">تحديث</button>
                </form>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-ink">{f.message}</p>
            </Card>
          ))}
          {!feedback.data?.length && <p className="text-sm text-muted">لا توجد رسائل.</p>}
        </div>
      </section>

      <section>
        <SectionHeader title="المساحات الإعلانية" icon="Layers" subtitle="تُعرض الإعلانات فقط بعد موافقة الزائر وعند ضبط معرّف AdSense" />
        <Card className="divide-y divide-line">
          {(ads.data ?? []).map((a) => (
            <form key={a.id} action={toggleAdSlot} className="flex items-center justify-between gap-2 p-3 text-sm">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="enabled" value={a.enabled ? "0" : "1"} />
              <span className="text-ink">
                {a.label_ar} <span dir="ltr" className="text-muted">({a.id})</span>
              </span>
              <button className="rounded-lg bg-surface-2 px-3 py-1 text-xs">{a.enabled ? "إيقاف" : "تفعيل"}</button>
            </form>
          ))}
        </Card>
      </section>

      <section>
        <SectionHeader title="المحتوى التحريري" icon="Scroll" />
        <Card className="p-5">
          <EditorialForm />
          <ul className="mt-4 space-y-1 text-sm">
            {(editorial.data ?? []).map((e) => (
              <li key={e.id} className="flex justify-between">
                <span>{e.title_ar} <span dir="ltr" className="text-muted">({e.kind}:{e.key})</span></span>
                <Badge tone={e.status === "published" ? "good" : "neutral"}>{e.status === "published" ? "منشور" : "مسودة"}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section>
        <SectionHeader title="البيانات المرجعية" icon="Map" />
        <Card className="num p-5 text-sm text-ink">
          {COUNTRIES.length} دول · {REGIONS.length} منطقة · {CITIES.length} مدينة · {CATEGORIES.length} تصنيف أماكن
          <p className="mt-1 text-xs text-muted">مصدر المدن: src/data/geo/gulf.json (يُولّد بـ npm run seed:geo) — لإضافة مدينة عدّل scripts/geo/build_geo.py ثم أعد التوليد والنشر.</p>
        </Card>
      </section>

      <section>
        <SectionHeader title="السجلات" icon="List" />
        <Card className="max-h-96 overflow-auto p-3">
          <ul dir="ltr" className="space-y-1 font-mono text-xs">
            {(logs.data ?? []).map((l) => (
              <li key={l.id} className={l.level === "error" ? "text-rose-600" : "text-muted"}>
                {l.created_at} [{l.level}] {l.event} {l.data ? JSON.stringify(l.data).slice(0, 200) : ""}
              </li>
            ))}
            {!logs.data?.length && <li className="text-muted">No logs.</li>}
          </ul>
        </Card>
      </section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-6 text-2xl font-bold text-ink">لوحة الإدارة</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Dashboard />
      </Suspense>
    </Container>
  );
}
