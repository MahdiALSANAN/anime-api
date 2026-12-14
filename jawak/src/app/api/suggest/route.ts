import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseBody } from "@/lib/api/http";
import { nearbyPlaces } from "@/lib/places/service";
import type { Place } from "@/lib/places/types";
import { candidateCategories, effectiveRadiusKm, rankSuggestions } from "@/lib/recommend/engine";
import { conditionsAt, currentHourIndex, scoreAll } from "@/lib/scoring/engine";
import { getActivityRules } from "@/lib/scoring/load";
import type { ActivityId, ActivityScore } from "@/lib/scoring/types";
import { getForecast } from "@/lib/weather/service";

const schema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  group: z.enum(["solo", "family", "friends"]),
  people: z.number().int().min(1).max(50),
  budget: z.enum(["any", "free", "low", "medium", "high"]),
  interest: z.string().regex(/^[a-z-]{2,40}$/).default("any"),
  maxKm: z.number().refine((v) => [5, 10, 25, 50, 100].includes(v)),
  hours: z.number().min(0.5).max(24),
  setting: z.enum(["any", "indoor", "outdoor"]),
});

/** POST /api/suggest — «اقترح لي طلعة»: 3–5 real suggestions ranked by weather, distance, rating. */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "suggest", 10);
  if (limited) return limited;
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const { lat, lon, ...request } = b.data;

  const [fc, rules] = await Promise.all([getForecast(lat, lon), getActivityRules()]);
  let scores: Partial<Record<ActivityId, ActivityScore>> = {};
  if (fc.ok) {
    const now = Math.floor(Date.now() / 1000);
    const list = scoreAll(rules, conditionsAt(fc.data, currentHourIndex(fc.data, now), true));
    scores = Object.fromEntries(list.map((s) => [s.activity, s]));
  }

  const cats = candidateCategories(request, scores);
  if (!cats.length) return jsonError(422, "لا توجد تصنيفات تناسب الخيارات المحددة، جرّب تعديلها");
  const radius = effectiveRadiusKm(request);
  const results = await Promise.all(
    cats.map((c) => nearbyPlaces({ center: { lat, lon }, radiusKm: radius <= 5 ? 5 : radius <= 10 ? 10 : radius <= 25 ? 25 : radius <= 50 ? 50 : 100, category: c, rank: "popularity", max: 8 })),
  );
  const byCat: Record<string, Place[]> = {};
  let provider: string | null = null;
  let attribution: { name: string; url: string } | null = null;
  const failures: string[] = [];
  results.forEach((r, i) => {
    if (r.ok) {
      byCat[cats[i]] = r.places;
      provider ??= r.provider;
      attribution ??= r.attribution;
    } else failures.push(r.message);
  });
  if (!Object.keys(byCat).length) return jsonError(503, failures[0] ?? "تعذر جلب الأماكن حالياً", { reason: "places_unavailable" });

  const suggestions = rankSuggestions(request, byCat, scores);
  return NextResponse.json(
    {
      ok: true,
      suggestions,
      weather: fc.ok
        ? { general: scores.general ?? null, temperature: fc.data.current.temperature, timezone: fc.data.location.timezone }
        : null,
      categories: cats,
      radiusKm: radius,
      provider,
      attribution,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
