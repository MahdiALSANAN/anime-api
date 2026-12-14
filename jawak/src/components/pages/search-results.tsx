"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SearchBox } from "@/components/layout/header-client";
import { useUserLocation } from "@/components/location/location-store";
import { openLocationDialog } from "@/components/location/location-dialog";
import { PlaceCard, PlaceCardSkeleton, ProviderAttribution } from "@/components/places/place-card";
import { Badge, Button, EmptyState, Notice, SectionHeader } from "@/components/ui/primitives";
import { useJson, useOutlook } from "@/lib/client/hooks";
import { getCity } from "@/lib/geo/data";
import { cityPath } from "@/lib/geo/urls";
import { outlookWeatherContext } from "@/lib/places/suitability";
import type { Place } from "@/lib/places/types";

type Resp = {
  ok: boolean;
  error?: string;
  reason?: string;
  query?: { categories: string[]; city: { slug: string; country: string; nameAr: string } | null; scopeAr: string; nearMe: boolean; indoor: boolean; countryWide: boolean };
  sections?: { category: string | null; titleAr: string; places: Place[]; error?: string }[];
  attribution?: { name: string; url: string } | null;
};

export function SearchResults() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const loc = useUserLocation();
  const ready = loc !== undefined;
  const url = q.length >= 2 && ready ? `/api/places/search?q=${encodeURIComponent(q)}${loc ? `&lat=${loc.lat.toFixed(4)}&lon=${loc.lon.toFixed(4)}` : ""}` : null;
  const { data, error, loading } = useJson<Resp>(url);
  const cityPoint = data?.query?.city ? getCity(data.query.city.country, data.query.city.slug) : undefined;
  const wxPoint = cityPoint ?? (loc ? { lat: loc.lat, lon: loc.lon } : null);
  const { outlook } = useOutlook(wxPoint);
  const wx = outlook ? outlookWeatherContext(outlook) : null;

  return (
    <div>
      <div className="mb-6 max-w-2xl">
        <SearchBox size="lg" key={q} />
      </div>
      {q.length < 2 ? (
        <EmptyState icon="Search" title="ابحث عن مكان أو نشاط">
          جرّب: «كافيهات قريبة مني»، «أفضل شاطئ في الخبر»، «أماكن عائلية في القطيف»، «شاليهات في البحرين».
        </EmptyState>
      ) : !ready || loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <PlaceCardSkeleton key={i} />
          ))}
        </div>
      ) : data?.reason === "location_required" ? (
        <EmptyState icon="LocateFixed" title="حدد موقعك أولاً" action={<Button onClick={openLocationDialog}>تحديد الموقع</Button>}>
          {error}
        </EmptyState>
      ) : error ? (
        <Notice tone="warn" icon="AlertTriangle">{error}</Notice>
      ) : data?.sections ? (
        <div className="space-y-10">
          {data.query && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>فهمنا بحثك:</span>
              {data.query.scopeAr && <Badge tone="info">{data.query.scopeAr}</Badge>}
              {data.query.indoor && <Badge tone="info">أماكن داخلية</Badge>}
              {data.sections.filter((s) => s.category).map((s) => (
                <Badge key={s.category}>{s.titleAr}</Badge>
              ))}
              {data.query.city && (
                <Link href={cityPath(getCity(data.query.city.country, data.query.city.slug)!)} className="font-semibold text-sky-600 hover:underline dark:text-sky-300">
                  طقس {data.query.city.nameAr} ←
                </Link>
              )}
            </div>
          )}
          {data.sections.map((s, i) => (
            <section key={i}>
              <SectionHeader title={s.titleAr} />
              {s.error ? (
                <Notice tone="warn">{s.error}</Notice>
              ) : s.places.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {s.places.map((p) => (
                    <PlaceCard key={p.id} place={p} weather={wx} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">لم نجد نتائج حقيقية مطابقة. جرّب صياغة أخرى أو نطاقاً أوسع.</p>
              )}
            </section>
          ))}
          <ProviderAttribution attribution={data.attribution} />
        </div>
      ) : null}
    </div>
  );
}
