"use client";
import clsx from "clsx";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { EmptyState, Notice } from "@/components/ui/primitives";
import { useJson } from "@/lib/client/hooks";
import type { LatLon } from "@/lib/geo/types";
import { getCategory } from "@/lib/places/categories";
import type { WeatherContext } from "@/lib/places/suitability";
import type { Place } from "@/lib/places/types";
import { PlaceCard, PlaceCardSkeleton, ProviderAttribution } from "./place-card";

export const RADII = [5, 10, 25, 50, 100] as const;
export type Radius = (typeof RADII)[number];

type NearbyResponse = { ok: boolean; places?: Place[]; provider?: string; attribution?: { name: string; url: string }; error?: string; reason?: string };

export function RadiusSelector({ value, onChange }: { value: Radius; onChange: (r: Radius) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="نطاق المسافة">
      {RADII.map((r) => (
        <button
          key={r}
          role="radio"
          aria-checked={r === value}
          onClick={() => onChange(r)}
          className={clsx("num rounded-lg px-2.5 py-1 text-xs font-medium transition-colors", r === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}
        >
          {r} كم
        </button>
      ))}
    </div>
  );
}

export function CategoryTabs({ categories, value, onChange }: { categories: string[]; value: string; onChange: (slug: string) => void }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="التصنيف">
      {categories.map((slug) => {
        const c = getCategory(slug);
        if (!c) return null;
        return (
          <button
            key={slug}
            role="tab"
            aria-selected={slug === value}
            onClick={() => onChange(slug)}
            className={clsx(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
              slug === value ? "border-sky-500 bg-sky-50 text-sky-700 dark:bg-navy-700 dark:text-sky-200" : "border-line bg-surface text-ink hover:bg-surface-2",
            )}
          >
            <Icon name={c.icon} className="size-4" />
            {c.nameAr}
          </button>
        );
      })}
    </div>
  );
}

/** Real nearby places by coordinates, with a 5/10/25/50/100 km radius filter. */
export function NearbyPlaces({
  center,
  categories,
  initialCategory,
  initialRadius = 10,
  weather,
  max = 8,
  showTabs = true,
  rank = "distance",
}: {
  center: LatLon | null | undefined;
  categories: string[];
  initialCategory?: string;
  initialRadius?: Radius;
  weather?: WeatherContext | null;
  max?: number;
  showTabs?: boolean;
  rank?: "distance" | "popularity";
}) {
  const [category, setCategory] = useState(initialCategory ?? categories[0]);
  const [radius, setRadius] = useState<Radius>(initialRadius);
  const url = center ? `/api/places/nearby?lat=${center.lat.toFixed(4)}&lon=${center.lon.toFixed(4)}&category=${category}&radius=${radius}&max=${max}&rank=${rank}` : null;
  const { data, error, loading } = useJson<NearbyResponse>(url);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {showTabs && categories.length > 1 ? <CategoryTabs categories={categories} value={category} onChange={setCategory} /> : <span />}
        <RadiusSelector value={radius} onChange={setRadius} />
      </div>
      {!center ? (
        <EmptyState icon="MapPin" title="حدد موقعك لعرض الأماكن القريبة">
          نستخدم موقعك أو المدينة التي تختارها لحساب المسافة الفعلية إلى كل مكان.
        </EmptyState>
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <PlaceCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <Notice tone="warn" icon="AlertTriangle">
          {error}
          {data?.reason === "not_configured" && " — يحتاج مدير الموقع إلى تفعيل مزود بيانات الأماكن."}
        </Notice>
      ) : data?.places?.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.places.map((p) => (
              <PlaceCard key={p.id} place={p} weather={weather} />
            ))}
          </div>
          <ProviderAttribution attribution={data.attribution} />
        </>
      ) : (
        <EmptyState icon="Search" title="لم نجد أماكن ضمن هذا النطاق">
          جرّب توسيع نطاق المسافة أو اختيار تصنيف آخر.
        </EmptyState>
      )}
    </div>
  );
}
