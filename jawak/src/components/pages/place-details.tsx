"use client";
import { Clock, ExternalLink, Globe, MapPin, Navigation, Phone, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useUserLocation } from "@/components/location/location-store";
import { FavoriteButton } from "@/components/places/favorite-button";
import { PlacePhoto, ProviderAttribution } from "@/components/places/place-card";
import { OutdoorScoreCard } from "@/components/score/score-views";
import { Badge, Card, EmptyState, Notice, Skeleton } from "@/components/ui/primitives";
import { CurrentWeather } from "@/components/weather/weather-views";
import { useJson, useOutlook } from "@/lib/client/hooks";
import { formatDistanceAr, haversineKm } from "@/lib/geo/distance";
import { directionsUrl } from "@/lib/maps/links";
import { getCategory } from "@/lib/places/categories";
import { outlookWeatherContext, PRICE_LABEL_AR, suitabilityTag } from "@/lib/places/suitability";
import type { PlaceDetails as Details } from "@/lib/places/types";

type Resp = { ok: boolean; place?: Details; attribution?: { name: string; url: string }; error?: string };

export function PlaceDetailsView({ id }: { id: string }) {
  const { data, error, loading } = useJson<Resp>(`/api/places/details?id=${encodeURIComponent(id)}`);
  const place = data?.place;
  const loc = useUserLocation();
  const { outlook } = useOutlook(place ? { lat: place.lat, lon: place.lon } : null);
  const [eta, setEta] = useState<{ min: number; km: number | null } | null>(null);

  useEffect(() => {
    if (!place || !loc) return;
    const ctrl = new AbortController();
    fetch("/api/places/eta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin: { lat: loc.lat, lon: loc.lon }, destinations: [{ lat: place.lat, lon: place.lon }] }),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then((j: { ok: boolean; rows?: { durationSeconds: number | null; distanceKm: number | null }[] }) => {
        const row = j.ok ? j.rows?.[0] : undefined;
        if (row?.durationSeconds != null) setEta({ min: Math.max(1, Math.round(row.durationSeconds / 60)), km: row.distanceKm });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [place, loc]);

  if (loading) return <Skeleton className="h-96" />;
  if (error || !place) return <EmptyState icon="MapPin" title="تعذر عرض هذا المكان">{error ?? "لم يتم العثور على المكان."}</EmptyState>;

  const cat = place.category ? getCategory(place.category) : undefined;
  const km = loc ? haversineKm(loc, place) : null;
  const tag = outlook ? suitabilityTag(place, outlookWeatherContext(outlook)) : null;
  const activityScore = outlook && cat?.activity ? outlook.scores.find((s) => s.activity === cat.activity) : undefined;
  const photos = place.photos?.length ? place.photos : place.photo ? [place.photo] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 overflow-hidden rounded-[var(--radius-card)]">
          {photos.length ? (
            photos.slice(0, 3).map((ph, i) => <PlacePhoto key={ph.ref} place={{ ...place, photo: ph }} width={i === 0 ? 1000 : 500} className={i === 0 ? "col-span-2 h-64 sm:h-80" : "h-36"} />)
          ) : (
            <PlacePhoto place={place} className="col-span-2 h-56" />
          )}
        </div>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-ink">{place.name}</h1>
              <p className="text-sm text-muted">{cat?.nameAr ?? place.typeLabel}</p>
            </div>
            <FavoriteButton kind="place" refId={place.id} name={place.name} category={place.category} className="border border-line" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {place.rating != null && (
              <span className="num inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="size-4 fill-sun-400 text-sun-400" /> {place.rating.toFixed(1)}
                {place.ratingCount != null && <span className="font-normal text-muted">({place.ratingCount.toLocaleString("en")} مراجعة)</span>}
              </span>
            )}
            {place.openNow != null && <Badge tone={place.openNow ? "good" : "bad"}>{place.openNow ? "مفتوح الآن" : "مغلق الآن"}</Badge>}
            {place.businessStatus === "CLOSED_TEMPORARILY" && <Badge tone="warn">مغلق مؤقتاً</Badge>}
            {place.priceLevel != null && <Badge>{PRICE_LABEL_AR[place.priceLevel]}</Badge>}
            {place.priceRangeText && <Badge>{place.priceRangeText}</Badge>}
            {tag && <Badge tone={tag.tone === "good" ? "good" : tag.tone === "ok" ? "ok" : tag.tone === "warn" ? "warn" : "info"}>{tag.textAr}</Badge>}
          </div>
          {place.editorialSummary && <p className="mt-4 leading-relaxed text-ink">{place.editorialSummary}</p>}
          <ul className="mt-4 space-y-2 text-sm text-ink">
            {place.address && (
              <li className="flex gap-2">
                <MapPin className="size-4 shrink-0 text-muted" /> {place.address}
              </li>
            )}
            {(km != null || eta) && (
              <li className="num flex gap-2">
                <Navigation className="size-4 shrink-0 text-muted" />
                {eta ? `${eta.min} دقيقة بالسيارة${eta.km != null ? ` (${formatDistanceAr(eta.km)})` : ""}` : `${formatDistanceAr(km!)} من موقعك (خط مستقيم)`}
              </li>
            )}
            {place.phone && (
              <li className="flex gap-2">
                <Phone className="size-4 shrink-0 text-muted" />
                <a href={`tel:${place.phone.replace(/\s/g, "")}`} dir="ltr" className="hover:underline">
                  {place.phone}
                </a>
              </li>
            )}
            {place.website && (
              <li className="flex gap-2">
                <Globe className="size-4 shrink-0 text-muted" />
                <a href={place.website} target="_blank" rel="noopener noreferrer nofollow" className="truncate text-sky-600 hover:underline dark:text-sky-300" dir="ltr">
                  {place.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              </li>
            )}
          </ul>
          {place.weekdayHours?.length ? (
            <details className="mt-4 text-sm">
              <summary className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                <Clock className="size-4 text-muted" /> ساعات العمل
              </summary>
              <ul className="mt-2 space-y-0.5 ps-6 text-muted">
                {place.weekdayHours.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </details>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href={directionsUrl({ lat: place.lat, lon: place.lon, placeId: place.id.startsWith("g:") ? place.id.slice(2) : undefined })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 dark:bg-sky-500 dark:text-navy-950"
            >
              <Navigation className="size-4" /> الاتجاهات في خرائط Google
            </a>
            {place.mapsUri && (
              <a href={place.mapsUri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface-2">
                عرض في الخرائط <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
          <ProviderAttribution attribution={data?.attribution} />
        </Card>
      </div>
      <aside className="space-y-4">
        <Card className="p-5">
          <h2 className="mb-3 font-bold text-ink">الطقس عند المكان الآن</h2>
          {outlook ? <CurrentWeather forecast={outlook.forecast} compact /> : <Skeleton className="h-20" />}
        </Card>
        {activityScore && (
          <Card className="p-5">
            <OutdoorScoreCard score={activityScore} title={`تقييم ${outlook!.rules.find((r) => r.id === activityScore.activity)?.nameAr ?? ""} الآن`} />
          </Card>
        )}
        {cat?.environment === "unknown" && place.outdoorSeating == null && (
          <Notice>لا تتوفر معلومات مؤكدة عن وجود جلسات خارجية في هذا المكان.</Notice>
        )}
      </aside>
    </div>
  );
}
