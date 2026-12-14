import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { FavoriteButton } from "@/components/places/favorite-button";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { Icon } from "@/components/ui/icon";
import { Card, Container, SectionHeader } from "@/components/ui/primitives";
import { getCountry, getRegion, nearbyCities } from "@/lib/geo/data";
import { formatDistanceAr } from "@/lib/geo/distance";
import type { City } from "@/lib/geo/types";
import { cityPath, countryPath, regionPath } from "@/lib/geo/urls";
import { getCachedOutlook } from "@/lib/outlook-server";
import { GROUPS } from "@/lib/places/categories";
import { CityLive } from "./city-live";

export async function CityView({ city }: { city: City }) {
  const country = getCountry(city.country)!;
  const region = getRegion(city.country, city.region);
  const outlook = await getCachedOutlook(city.lat, city.lon, city.coastal);
  const near = nearbyCities(city, 160, 6);
  const crumbs = [
    { name: country.nameAr, path: countryPath(country.slug) },
    ...(region && country.cityUrlStyle === "nested" ? [{ name: region.nameAr, path: regionPath(region) }] : []),
    { name: city.nameAr, path: cityPath(city) },
  ];

  return (
    <Container className="py-6 sm:py-8">
      <Breadcrumbs items={crumbs} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "City",
          name: city.nameAr,
          alternateName: city.nameEn,
          containedInPlace: { "@type": "Country", name: country.nameAr },
          geo: { "@type": "GeoCoordinates", latitude: city.lat, longitude: city.lon },
        }}
      />
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">طقس {city.nameAr} اليوم وأفضل وقت للخروج</h1>
          <p className="mt-1 text-sm text-muted">
            {region ? `${region.nameAr}، ` : ""}
            {country.nameAr} — الطقس اللحظي وتوقعات 7 أيام وتقييم الطلعات والأماكن القريبة.
          </p>
        </div>
        <FavoriteButton kind="city" refId={`${city.country}/${city.slug}`} name={city.nameAr} className="shrink-0 border border-line" />
      </div>

      <CityLive point={{ lat: city.lat, lon: city.lon }} label={city.nameAr} initial={outlook} coastal={city.coastal} />

      <AdSlot slot="city-page" className="my-10" />

      <section aria-labelledby="explore-title" className="mt-12">
        <SectionHeader id="explore-title" title={`اكتشف ${city.nameAr}`} icon="Compass" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {GROUPS.map((g) => (
            <Link key={g.slug} href={`/places/${g.slug}?city=${city.country}/${city.slug}`} className="group">
              <Card className="flex h-full items-center gap-3 p-3 transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600 dark:bg-navy-700 dark:text-sky-300">
                  <Icon name={g.icon} className="size-5" />
                </span>
                <span className="text-sm font-medium text-ink">{g.nameAr}</span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {near.length > 0 && (
        <section aria-labelledby="near-title" className="mt-12">
          <SectionHeader id="near-title" title={`مدن قريبة من ${city.nameAr}`} icon="Route" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {near.map(({ city: c, distanceKm }) => (
              <Link key={`${c.country}/${c.slug}`} href={cityPath(c)} className="group">
                <Card className="flex items-center justify-between p-4 transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                  <div>
                    <p className="font-semibold text-ink">{c.nameAr}</p>
                    <p className="num text-xs text-muted">{formatDistanceAr(distanceKm)} (خط مستقيم)</p>
                  </div>
                  <Icon name="ChevronLeft" className="size-4 text-muted" />
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
      {city.coordSource === "editorial" && <p className="mt-8 text-xs text-muted">إحداثيات هذه المدينة مراجعة من فريق جوّك.</p>}
    </Container>
  );
}
