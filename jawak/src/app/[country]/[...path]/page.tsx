import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CityView } from "@/components/geo/city-view";
import { RegionView } from "@/components/geo/region-view";
import { OutlookSkeleton } from "@/components/weather/live-outlook";
import { Container } from "@/components/ui/primitives";
import { COUNTRIES, getCities, getCountry, getRegion } from "@/lib/geo/data";
import { allGeoSubPaths, cityPath, regionPath, resolveGeoPath } from "@/lib/geo/urls";

/**
 * Prerender only the busiest cities at build time (each page calls the weather API).
 * Every other region/city page is rendered on its first visit and then cached (ISR),
 * which keeps builds within the weather provider's rate limits.
 */
const PRERENDER_PER_COUNTRY = 4;
export function generateStaticParams() {
  const keep = new Set(
    COUNTRIES.flatMap((c) =>
      getCities(c.slug)
        .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
        .slice(0, PRERENDER_PER_COUNTRY)
        .map((city) => cityPath(city)),
    ),
  );
  return allGeoSubPaths()
    .filter(({ country, path }) => keep.has(`/${country}/${path.join("/")}`))
    .map(({ country, path }) => ({ country, path }));
}

export async function generateMetadata({ params }: PageProps<"/[country]/[...path]">): Promise<Metadata> {
  const { country, path } = await params;
  const r = resolveGeoPath(country, path);
  const c = getCountry(country);
  if (r.kind === "city") {
    const region = getRegion(r.city.country, r.city.region);
    return {
      title: `طقس ${r.city.nameAr} اليوم وأفضل وقت للخروج`,
      description: `طقس ${r.city.nameAr}${region ? ` (${region.nameAr})` : ""} الآن وتوقعات الساعات والأيام القادمة، وتقييم جوّك للطلعات، وأفضل وقت للخروج، وأماكن قريبة في ${r.city.nameAr} وما حولها.`,
      alternates: { canonical: cityPath(r.city) },
      openGraph: { title: `طقس ${r.city.nameAr} | جوّك`, url: cityPath(r.city) },
    };
  }
  if (r.kind === "region") {
    return {
      title: `طقس ${r.region.nameAr} — ${c?.nameAr ?? ""}`,
      description: `الطقس وأفضل أوقات الخروج في مدن ${r.region.nameAr}، ${c?.nameAr ?? ""}.`,
      alternates: { canonical: regionPath(r.region) },
    };
  }
  return { title: "الصفحة غير موجودة", robots: { index: false } };
}

async function GeoContent({ params }: Pick<PageProps<"/[country]/[...path]">, "params">) {
  const { country, path } = await params;
  const r = resolveGeoPath(country, path);
  if (r.kind === "city") return <CityView city={r.city} />;
  if (r.kind === "region") return <RegionView region={r.region} />;
  notFound();
}

export default function GeoPage(props: PageProps<"/[country]/[...path]">) {
  return (
    <Suspense
      fallback={
        <Container className="py-8">
          <div className="skeleton mb-6 h-8 w-64 rounded" />
          <OutlookSkeleton />
        </Container>
      }
    >
      <GeoContent params={props.params} />
    </Suspense>
  );
}
