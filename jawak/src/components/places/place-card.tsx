"use client";
import clsx from "clsx";
import { ExternalLink, MapPin, Navigation, Star } from "lucide-react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/primitives";
import { formatDistanceAr } from "@/lib/geo/distance";
import { directionsUrl } from "@/lib/maps/links";
import { getCategory } from "@/lib/places/categories";
import { PRICE_LABEL_AR, suitabilityTag, type WeatherContext } from "@/lib/places/suitability";
import type { Place } from "@/lib/places/types";
import { FavoriteButton } from "./favorite-button";

export function placeHref(p: Place) {
  return `/place/${encodeURIComponent(p.id)}`;
}

/** Place photo through the server proxy. Shows the author attribution Google requires. */
export function PlacePhoto({ place, className, width = 480 }: { place: Place; className?: string; width?: number }) {
  const cat = place.category ? getCategory(place.category) : undefined;
  if (!place.photo) {
    return (
      <div className={clsx("grid place-items-center bg-gradient-to-br from-sky-100 to-teal-50 text-sky-600 dark:from-navy-800 dark:to-navy-700 dark:text-sky-300", className)}>
        <Icon name={cat?.icon ?? "MapPin"} className="size-10 opacity-70" />
      </div>
    );
  }
  const attr = place.photo.attributions[0];
  return (
    <div className={clsx("relative overflow-hidden bg-surface-2", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived provider URL via redirect; next/image would cache it */}
      <img
        src={`/api/places/photo?ref=${encodeURIComponent(place.photo.ref)}&w=${width}`}
        alt={place.name}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
      {attr && (
        <span className="absolute bottom-1 start-1 max-w-[80%] truncate rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white">
          {attr.uri ? (
            <a href={attr.uri} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              {attr.name}
            </a>
          ) : (
            attr.name
          )}
        </span>
      )}
    </div>
  );
}

export function PlaceCard({ place, weather, compact = false }: { place: Place; weather?: WeatherContext | null; compact?: boolean }) {
  const cat = place.category ? getCategory(place.category) : undefined;
  const tag = suitabilityTag(place, weather ?? null);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]">
      <div className="relative">
        <PlacePhoto place={place} className={compact ? "h-32" : "h-40"} />
        <FavoriteButton kind="place" refId={place.id} name={place.name} category={place.category} className="absolute end-2 top-2" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <h3 className="line-clamp-1 font-semibold text-ink">
            <Link href={placeHref(place)} className="after:absolute after:inset-0 after:content-['']">
              {place.name}
            </Link>
          </h3>
          <p className="line-clamp-1 text-xs text-muted">
            {cat?.nameAr ?? place.typeLabel}
            {place.address && ` · ${place.address}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {place.rating != null && (
            <span className="num inline-flex items-center gap-1 text-ink">
              <Star className="size-3.5 fill-sun-400 text-sun-400" />
              {place.rating.toFixed(1)}
              {place.ratingCount != null && <span className="text-muted">({place.ratingCount.toLocaleString("en")})</span>}
            </span>
          )}
          {place.distanceKm != null && (
            <span className="num inline-flex items-center gap-1">
              <MapPin className="size-3.5" />
              {formatDistanceAr(place.distanceKm)}
            </span>
          )}
          {place.driveSeconds != null && <span className="num">{Math.max(1, Math.round(place.driveSeconds / 60))} د بالسيارة</span>}
          {place.openNow != null && <span className={place.openNow ? "text-teal-600 dark:text-teal-300" : "text-rose-600 dark:text-rose-300"}>{place.openNow ? "مفتوح الآن" : "مغلق الآن"}</span>}
          {place.priceLevel != null && <span>{PRICE_LABEL_AR[place.priceLevel]}</span>}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          {tag ? <Badge tone={tag.tone === "good" ? "good" : tag.tone === "ok" ? "ok" : tag.tone === "warn" ? "warn" : "info"}>{tag.textAr}</Badge> : <span />}
          <a
            href={directionsUrl({ lat: place.lat, lon: place.lon, placeId: place.id.startsWith("g:") ? place.id.slice(2) : undefined })}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-navy-700"
          >
            <Navigation className="size-3.5" />
            الاتجاهات
            <ExternalLink className="size-3" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <div className="skeleton h-40" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-4 w-2/3 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
        <div className="skeleton h-3 w-1/3 rounded" />
      </div>
    </div>
  );
}

export function ProviderAttribution({ attribution }: { attribution: { name: string; url: string } | null | undefined }) {
  if (!attribution) return null;
  return (
    <p className="mt-3 text-xs text-muted">
      بيانات الأماكن من{" "}
      <a href={attribution.url} target="_blank" rel="noopener noreferrer" className="underline">
        {attribution.name}
      </a>
      . التقييمات والمعلومات كما يقدمها المصدر.
    </p>
  );
}
