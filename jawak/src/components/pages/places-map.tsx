"use client";
import { AdvancedMarker, APIProvider, InfoWindow, Map, Pin } from "@vis.gl/react-google-maps";
import Link from "next/link";
import { useState } from "react";
import { useCurrentPoint } from "@/components/location/current-point";
import { DefaultLocationNotice } from "@/components/location/default-notice";
import { CategoryTabs, RadiusSelector, type Radius } from "@/components/places/nearby-places";
import { placeHref, ProviderAttribution } from "@/components/places/place-card";
import { Notice } from "@/components/ui/primitives";
import { useJson } from "@/lib/client/hooks";
import { formatDistanceAr } from "@/lib/geo/distance";
import type { Place } from "@/lib/places/types";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
// Advanced markers need a Map ID. DEMO_MAP_ID is Google's documented ID for development.
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
const ZOOM: Record<Radius, number> = { 5: 13, 10: 12, 25: 11, 50: 10, 100: 9 };
const CATS = ["cafes", "restaurants", "parks", "beaches", "malls", "entertainment-centers", "hotels", "museums"];

type Resp = { ok: boolean; places?: Place[]; attribution?: { name: string; url: string }; error?: string };

export function PlacesMap() {
  const { point, isDefault, city } = useCurrentPoint();
  const [category, setCategory] = useState(CATS[0]);
  const [radius, setRadius] = useState<Radius>(10);
  const [minRating, setMinRating] = useState(0);
  const [active, setActive] = useState<Place | null>(null);
  const url = point ? `/api/places/nearby?lat=${point.lat.toFixed(4)}&lon=${point.lon.toFixed(4)}&category=${category}&radius=${radius}&max=20` : null;
  const { data, error, loading } = useJson<Resp>(url);
  const places = (data?.places ?? []).filter((p) => (p.rating ?? 0) >= minRating);

  return (
    <div>
      {isDefault && city && <DefaultLocationNotice cityName={city.nameAr} />}
      <div className="mb-3 space-y-3">
        <CategoryTabs categories={CATS} value={category} onChange={setCategory} />
        <div className="flex flex-wrap items-center gap-3">
          <RadiusSelector value={radius} onChange={setRadius} />
          <label className="flex items-center gap-2 text-sm text-muted">
            التقييم
            <select value={minRating} onChange={(e) => setMinRating(Number(e.target.value))} className="rounded-lg border border-line bg-surface px-2 py-1 text-ink">
              <option value={0}>الكل</option>
              <option value={4}>4+ نجوم</option>
              <option value={4.5}>4.5+ نجوم</option>
            </select>
          </label>
          {loading && <span className="text-xs text-muted">جاري التحميل…</span>}
        </div>
      </div>
      {error && <Notice tone="warn" className="mb-3">{error}</Notice>}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="h-[60vh] min-h-[380px] overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2">
          {!KEY ? (
            <div className="grid h-full place-items-center p-6 text-center text-sm text-muted">
              <div>
                <p className="font-semibold text-ink">الخريطة التفاعلية غير مفعّلة بعد</p>
                <p className="mt-1">يحتاج مدير الموقع إلى إضافة مفتاح Google Maps JavaScript API. القائمة المجاورة تعرض الأماكن الحقيقية مع المسافات.</p>
              </div>
            </div>
          ) : point ? (
            <APIProvider apiKey={KEY} language="ar" region="SA">
              <Map key={`${point.lat},${point.lon},${radius}`} mapId={MAP_ID} defaultCenter={{ lat: point.lat, lng: point.lon }} defaultZoom={ZOOM[radius]} gestureHandling="greedy" disableDefaultUI={false} className="size-full">
                <AdvancedMarker position={{ lat: point.lat, lng: point.lon }} title="موقعك">
                  <Pin background="#2a90e0" borderColor="#0b2545" glyphColor="#ffffff" />
                </AdvancedMarker>
                {places.map((p) => (
                  <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lon }} title={p.name} onClick={() => setActive(p)}>
                    <Pin background={active?.id === p.id ? "#ef6b5b" : "#16a693"} borderColor="#0b2545" glyphColor="#ffffff" />
                  </AdvancedMarker>
                ))}
                {active && (
                  <InfoWindow position={{ lat: active.lat, lng: active.lon }} onCloseClick={() => setActive(null)} headerContent={<strong>{active.name}</strong>}>
                    <div className="text-sm text-navy-900" dir="rtl">
                      {active.rating != null && <p>★ {active.rating.toFixed(1)}</p>}
                      {active.distanceKm != null && <p>{formatDistanceAr(active.distanceKm)}</p>}
                      <Link href={placeHref(active)} className="font-semibold text-sky-600 underline">
                        التفاصيل
                      </Link>
                    </div>
                  </InfoWindow>
                )}
              </Map>
            </APIProvider>
          ) : null}
        </div>
        <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
          {places.map((p) => (
            <li key={p.id}>
              <button onClick={() => setActive(p)} className={`w-full rounded-xl border px-3 py-2.5 text-start transition-colors ${active?.id === p.id ? "border-sky-400 bg-sky-50 dark:bg-navy-800" : "border-line bg-surface hover:bg-surface-2"}`}>
                <p className="font-medium text-ink">{p.name}</p>
                <p className="num text-xs text-muted">
                  {p.rating != null && `★ ${p.rating.toFixed(1)} · `}
                  {p.distanceKm != null && formatDistanceAr(p.distanceKm)}
                </p>
              </button>
            </li>
          ))}
          {!loading && data?.ok && !places.length && <li className="text-sm text-muted">لا توجد نتائج ضمن هذه الفلاتر.</li>}
        </ul>
      </div>
      <ProviderAttribution attribution={data?.attribution} />
    </div>
  );
}
