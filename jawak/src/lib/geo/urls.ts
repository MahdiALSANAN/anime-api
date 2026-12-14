import { CITIES, getCountry, getRegion, getCity, REGIONS } from "./data";
import type { City, Region } from "./types";

/**
 * URL scheme
 *   /saudi                         country
 *   /saudi/eastern                 region
 *   /saudi/eastern/qatif           city (nested countries: Saudi Arabia)
 *   /uae/dubai                     city (flat countries: UAE, Kuwait, Bahrain, Qatar, Oman)
 *   /uae/dubai-emirate             region (flat countries; slugs never collide with city slugs)
 */
export function countryPath(country: string): string {
  return `/${country}`;
}

export function regionPath(r: Pick<Region, "country" | "slug">): string {
  return `/${r.country}/${r.slug}`;
}

export function cityPath(c: Pick<City, "country" | "region" | "slug">): string {
  const country = getCountry(c.country);
  if (country?.cityUrlStyle === "nested") return `/${c.country}/${c.region}/${c.slug}`;
  return `/${c.country}/${c.slug}`;
}

export type ResolvedGeoPath =
  | { kind: "region"; region: Region }
  | { kind: "city"; city: City }
  | { kind: "none" };

/** Resolve the segments that follow the country slug. */
export function resolveGeoPath(country: string, segments: string[]): ResolvedGeoPath {
  const c = getCountry(country);
  if (!c) return { kind: "none" };
  if (segments.length === 1) {
    const region = getRegion(country, segments[0]);
    if (region) return { kind: "region", region };
    if (c.cityUrlStyle === "flat") {
      const city = getCity(country, segments[0]);
      if (city) return { kind: "city", city };
    }
    return { kind: "none" };
  }
  if (segments.length === 2 && c.cityUrlStyle === "nested") {
    const city = getCity(country, segments[1]);
    if (city && city.region === segments[0]) return { kind: "city", city };
  }
  return { kind: "none" };
}

/** Every geo path below a country (for generateStaticParams and the sitemap). */
export function allGeoSubPaths(): { country: string; path: string[] }[] {
  const out: { country: string; path: string[] }[] = [];
  for (const r of REGIONS) out.push({ country: r.country, path: [r.slug] });
  for (const c of CITIES) {
    const p = cityPath(c).split("/").filter(Boolean);
    out.push({ country: p[0], path: p.slice(1) });
  }
  return out;
}
