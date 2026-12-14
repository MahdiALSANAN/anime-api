import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseBody } from "@/lib/api/http";
import { getCityByKey } from "@/lib/geo/data";
import { drivingMatrix } from "@/lib/maps/routes";
import { nearbyPlaces } from "@/lib/places/service";
import type { Place } from "@/lib/places/types";
import { getActivityRules } from "@/lib/scoring/load";
import { buildTripPlan, tripCategories, TRIP_TYPES } from "@/lib/trip/plan";
import { getForecast } from "@/lib/weather/service";

const cityKey = z.string().regex(/^[a-z]+\/[a-z0-9-]+$/);
const schema = z.object({
  origin: cityKey,
  destination: cityKey,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  durationType: z.enum(["day", "weekend", "multi"]),
  days: z.number().int().min(1).max(7).default(1),
  tripType: z.enum(TRIP_TYPES.map((t) => t.id) as [string, ...string[]]),
  people: z.number().int().min(1).max(50),
  budget: z.enum(["any", "low", "medium", "high"]),
});

/** POST /api/trip/plan — weather-aware trip plan built only from real forecast + real places. */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "trip", 10);
  if (limited) return limited;
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const origin = getCityByKey(b.data.origin);
  const destination = getCityByKey(b.data.destination);
  if (!origin || !destination) return jsonError(400, "مدينة غير معروفة");

  const today = new Date().toISOString().slice(0, 10);
  if (b.data.date < today) return jsonError(400, "تاريخ الرحلة يجب ألا يكون في الماضي");

  const input = { ...b.data, origin, destination } as Parameters<typeof buildTripPlan>[0];
  const cats = tripCategories(input);

  const [fc, rules, drive, ...placeResults] = await Promise.all([
    getForecast(destination.lat, destination.lon, { days: 16, marine: destination.coastal }),
    getActivityRules(),
    origin.slug === destination.slug && origin.country === destination.country
      ? Promise.resolve(null)
      : drivingMatrix(origin, [destination]),
    ...cats.map((c) => nearbyPlaces({ center: destination, radiusKm: 25, category: c, rank: "popularity", max: 8 })),
  ]);

  const places: Record<string, Place[]> = {};
  const attribution: { name: string; url: string }[] = [];
  let anyPlaces = false;
  cats.forEach((c, i) => {
    const r = placeResults[i];
    if (r.ok) {
      places[c] = r.places;
      anyPlaces ||= r.places.length > 0;
      if (!attribution.some((a) => a.name === r.attribution.name)) attribution.push(r.attribution);
    }
  });
  if (fc.ok) attribution.push(...fc.data.meta.attribution);

  const d = drive?.[0];
  const plan = buildTripPlan(input, {
    forecast: fc.ok ? fc.data : null,
    places,
    drive: d?.durationSeconds != null ? { durationSeconds: d.durationSeconds, distanceKm: d.distanceKm } : null,
    rules,
    attribution,
  });

  return NextResponse.json(
    { ok: true, plan, placesAvailable: anyPlaces, weatherAvailable: fc.ok },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
