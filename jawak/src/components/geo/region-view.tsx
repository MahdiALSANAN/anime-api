import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Card, Container, SectionHeader } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icon";
import { CurrentWeather, WeatherMeta } from "@/components/weather/weather-views";
import { OutdoorScoreCard } from "@/components/score/score-views";
import { getCities, getCountry } from "@/lib/geo/data";
import type { City, Region } from "@/lib/geo/types";
import { cityPath, countryPath, regionPath } from "@/lib/geo/urls";
import { getCachedOutlook } from "@/lib/outlook-server";

export function mainCity(cities: City[]) {
  return [...cities].sort((a, b) => (b.population ?? 0) - (a.population ?? 0))[0];
}

/** Weather snapshot of a city, rendered on the server (cached). */
export async function CitySnapshot({ city, showScore = true }: { city: City; showScore?: boolean }) {
  const o = await getCachedOutlook(city.lat, city.lon, city.coastal);
  if (!o) {
    return (
      <Card className="p-5 text-sm text-muted">
        تعذر جلب طقس {city.nameAr} حالياً.{" "}
        <Link href={cityPath(city)} className="font-semibold text-sky-600 underline">
          افتح صفحة المدينة
        </Link>
      </Card>
    );
  }
  const general = o.scores.find((s) => s.activity === "general");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <CurrentWeather forecast={o.forecast} label={`${city.nameAr} — آخر رصد`} />
        <div className="mt-4">
          <WeatherMeta forecast={o.forecast} nowMs={null} />
        </div>
        <Link href={cityPath(city)} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300">
          الطقس المباشر والتوقعات <Icon name="ChevronLeft" className="size-4" />
        </Link>
      </Card>
      {showScore && general && (
        <Card className="p-5">
          <OutdoorScoreCard score={general} title={`تقييم الطلعة في ${city.nameAr} (وقت الرصد)`} />
        </Card>
      )}
    </div>
  );
}

export function CityList({ cities }: { cities: City[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {cities.map((c) => (
        <li key={c.slug}>
          <Link href={cityPath(c)} className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-sky-300 hover:bg-sky-50 dark:hover:bg-navy-800">
            {c.nameAr}
            <Icon name="ChevronLeft" className="size-4 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RegionView({ region }: { region: Region }) {
  const country = getCountry(region.country)!;
  const cities = getCities(region.country, region.slug).sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  const main = mainCity(cities);
  return (
    <Container className="py-6 sm:py-8">
      <Breadcrumbs items={[{ name: country.nameAr, path: countryPath(country.slug) }, { name: region.nameAr, path: regionPath(region) }]} />
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">طقس {region.nameAr}</h1>
      <p className="mt-1 mb-6 text-sm text-muted">
        مدن {region.nameAr} في {country.nameAr}: الطقس الحالي والتوقعات وأفضل أوقات الخروج والأماكن.
      </p>
      {main && <CitySnapshot city={main} />}
      <section className="mt-10" aria-labelledby="cities-title">
        <SectionHeader id="cities-title" title={`مدن ${region.nameAr}`} icon="MapPin" />
        {cities.length ? <CityList cities={cities} /> : <p className="text-sm text-muted">لم تُضف مدن لهذه المنطقة بعد.</p>}
      </section>
    </Container>
  );
}
