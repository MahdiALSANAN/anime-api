import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseQuery } from "@/lib/api/http";
import { nearbyPlaces } from "@/lib/places/service";

const schema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  category: z.string().regex(/^[a-z-]{2,40}$/),
  radius: z.coerce.number().refine((v) => [5, 10, 25, 50, 100].includes(v)).default(10),
  rank: z.enum(["distance", "popularity"]).default("distance"),
  max: z.coerce.number().int().min(1).max(20).default(12),
  extra: z.string().max(40).optional(),
});

/** GET /api/places/nearby — real places by coordinates + real distance (not by city name). */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "places", 40);
  if (limited) return limited;
  const q = parseQuery(req, schema);
  if (!q.ok) return q.res;
  const { lat, lon, category, radius, rank, max, extra } = q.data;
  const result = await nearbyPlaces({ center: { lat, lon }, radiusKm: radius, category, rank, max, extraText: extra });
  if (!result.ok) {
    const status = result.reason === "not_configured" ? 503 : result.reason === "unsupported" ? 422 : 502;
    return jsonError(status, result.message, { reason: result.reason });
  }
  // Google Places content must not be cached by intermediaries.
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
