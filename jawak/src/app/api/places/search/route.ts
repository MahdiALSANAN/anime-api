import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseQuery as parseParams } from "@/lib/api/http";
import { getCapital, getCities } from "@/lib/geo/data";
import { haversineKm } from "@/lib/geo/distance";
import type { LatLon } from "@/lib/geo/types";
import { getCategory } from "@/lib/places/categories";
import { nearbyPlaces, textSearchPlaces } from "@/lib/places/service";
import type { Place } from "@/lib/places/types";
import { categoriesFor, parseQuery } from "@/lib/search/parse";

const schema = z.object({
  q: z.string().trim().min(2).max(120),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
  radius: z.coerce.number().refine((v) => [5, 10, 25, 50, 100].includes(v)).default(25),
});

interface Section {
  category: string | null;
  titleAr: string;
  places: Place[];
  error?: string;
}

/** GET /api/places/search?q=… — understands category, place, "near me" and modifiers. */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "search", 30);
  if (limited) return limited;
  const p = parseParams(req, schema);
  if (!p.ok) return p.res;
  const { q, lat, lon, radius } = p.data;
  const parsed = parseQuery(q);
  const user: LatLon | null = lat != null && lon != null ? { lat, lon } : null;

  let center: LatLon | null = null;
  let scopeAr = "";
  let countryWide = false;
  if (parsed.city) {
    center = parsed.city;
    scopeAr = parsed.city.nameAr;
  } else if (parsed.region) {
    const main = getCities(parsed.region.country, parsed.region.slug).sort((a, b) => (b.population ?? 0) - (a.population ?? 0))[0];
    if (main) {
      center = main;
      scopeAr = parsed.region.nameAr;
    }
  } else if (parsed.nearMe && user) {
    center = user;
    scopeAr = "قريب منك";
  } else if (parsed.country) {
    countryWide = true;
    scopeAr = parsed.country.nameAr;
    center = getCapital(parsed.country.slug) ?? null;
  } else if (user) {
    center = user;
    scopeAr = "قريب منك";
  }

  if (parsed.nearMe && !user && !parsed.city) {
    return jsonError(400, "حدد موقعك أولاً للبحث عن الأماكن القريبة منك", { reason: "location_required" });
  }

  const cats = categoriesFor(parsed);
  const sections: Section[] = [];
  let provider: string | null = null;
  let attribution: { name: string; url: string } | null = null;

  if (cats.length && center) {
    const radiusKm = parsed.city || parsed.region ? Math.max(radius, 25) : radius;
    const results = await Promise.all(
      cats.map(async (slug) => {
        const cat = getCategory(slug)!;
        if (countryWide) {
          const r = await textSearchPlaces({ text: `${cat.google.textQuery} ${parsed.country!.nameAr}`, regionCode: parsed.country!.iso2, max: 12 });
          return { slug, r };
        }
        const extra = parsed.seaView && slug !== "seaview-restaurants" ? "مطل على البحر" : undefined;
        const r = await nearbyPlaces({
          center: center!,
          radiusKm: radiusKm,
          category: slug,
          rank: parsed.best ? "popularity" : "distance",
          max: 12,
          extraText: extra,
        });
        return { slug, r };
      }),
    );
    for (const { slug, r } of results) {
      const cat = getCategory(slug)!;
      if (r.ok) {
        provider ??= r.provider;
        attribution ??= r.attribution;
        let places = r.places;
        if (user && center !== user) places = places.map((pl) => ({ ...pl, distanceKm: haversineKm(user, pl) }));
        if (parsed.best) places = [...places].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        sections.push({ category: slug, titleAr: cat.nameAr, places });
      } else {
        sections.push({ category: slug, titleAr: cat.nameAr, places: [], error: r.message });
      }
    }
  } else {
    const text = parsed.remainder || q;
    const r = await textSearchPlaces({ text, center: center ?? undefined, radiusKm: center ? radius : undefined, regionCode: parsed.country?.iso2, max: 15 });
    if (r.ok) {
      provider = r.provider;
      attribution = r.attribution;
      sections.push({ category: null, titleAr: `نتائج «${text}»`, places: r.places });
    } else {
      sections.push({ category: null, titleAr: `نتائج «${text}»`, places: [], error: r.message });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      query: {
        raw: q,
        categories: cats,
        group: parsed.group ?? null,
        city: parsed.city ? { slug: parsed.city.slug, country: parsed.city.country, nameAr: parsed.city.nameAr } : null,
        country: parsed.country?.slug ?? null,
        nearMe: parsed.nearMe,
        indoor: parsed.indoor,
        scopeAr,
        countryWide,
        distanceFrom: user ? "user" : "center",
      },
      sections,
      provider,
      attribution,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
