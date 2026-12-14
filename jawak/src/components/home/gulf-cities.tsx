import Link from "next/link";
import { Card } from "@/components/ui/primitives";
import { COUNTRIES, getCities } from "@/lib/geo/data";
import { cityPath, countryPath } from "@/lib/geo/urls";

/** «استكشف مدن الخليج» — static, links into the city pages. */
export function GulfCities({ perCountry = 6 }: { perCountry?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {COUNTRIES.map((c) => {
        const cities = getCities(c.slug)
          .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
          .slice(0, perCountry);
        return (
          <Card key={c.slug} className="p-4">
            <Link href={countryPath(c.slug)} className="font-bold text-ink hover:text-sky-600">
              {c.nameAr}
            </Link>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {cities.map((city) => (
                <li key={city.slug}>
                  <Link href={cityPath(city)} className="inline-block rounded-full bg-surface-2 px-3 py-1 text-sm text-ink hover:bg-sky-100 dark:hover:bg-navy-700">
                    {city.nameAr}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
