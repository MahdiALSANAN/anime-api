import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CityList, CitySnapshot } from "@/components/geo/region-view";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Card, Container, SectionHeader } from "@/components/ui/primitives";
import { OutlookSkeleton } from "@/components/weather/live-outlook";
import { COUNTRIES, getCapital, getCities, getCountry, getRegions } from "@/lib/geo/data";
import { countryPath, regionPath } from "@/lib/geo/urls";

export function generateStaticParams() {
  return COUNTRIES.map((c) => ({ country: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[country]">): Promise<Metadata> {
  const { country } = await params;
  const c = getCountry(country);
  if (!c) return { title: "الصفحة غير موجودة", robots: { index: false } };
  return {
    title: `طقس ${c.nameAr} اليوم — المدن وأفضل وقت للخروج`,
    description: `الطقس الحالي والتوقعات في مدن ${c.nameAr}، مع تقييم جوّك للطلعات وأفضل أوقات الخروج والأماكن القريبة.`,
    alternates: { canonical: countryPath(c.slug) },
  };
}

async function CountryContent({ params }: Pick<PageProps<"/[country]">, "params">) {
  const { country } = await params;
  const c = getCountry(country);
  if (!c) notFound();
  const capital = getCapital(c.slug);
  const regions = getRegions(c.slug);
  const cities = getCities(c.slug).sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  return (
    <Container className="py-6 sm:py-8">
      <Breadcrumbs items={[{ name: c.nameAr, path: countryPath(c.slug) }]} />
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">طقس {c.nameAr}</h1>
      <p className="mt-1 mb-6 text-sm text-muted">{c.nameArFull} — اختر مدينتك لمعرفة الطقس المباشر وأفضل وقت للخروج والأماكن القريبة.</p>
      {capital && <CitySnapshot city={capital} />}
      <section className="mt-10" aria-labelledby="cities-title">
        <SectionHeader id="cities-title" title={`مدن ${c.nameAr}`} icon="MapPin" />
        <CityList cities={cities} />
      </section>
      {regions.length > 1 && (
        <section className="mt-10" aria-labelledby="regions-title">
          <SectionHeader id="regions-title" title="المناطق" icon="Map" />
          <div className="flex flex-wrap gap-2">
            {regions.map((r) => (
              <Link key={r.slug} href={regionPath(r)}>
                <Card className="px-4 py-2 text-sm text-ink hover:border-sky-300">{r.nameAr}</Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}

export default function CountryPage(props: PageProps<"/[country]">) {
  return (
    <Suspense fallback={<Container className="py-8"><OutlookSkeleton /></Container>}>
      <CountryContent params={props.params} />
    </Suspense>
  );
}
