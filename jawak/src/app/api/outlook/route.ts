import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseQuery } from "@/lib/api/http";
import { buildOutlook } from "@/lib/outlook";
import { getActivityRules } from "@/lib/scoring/load";
import { getForecast } from "@/lib/weather/service";

const schema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  days: z.coerce.number().int().min(1).max(16).default(7),
  marine: z.enum(["0", "1"]).default("1"),
  full: z.enum(["0", "1"]).default("0"),
});

/**
 * GET /api/outlook?lat&lon — live weather + JAWAK OUTDOOR SCORE + BEST TIME TO GO + smart messages.
 * The forecast itself is cached server-side (15 min); the analysis is recomputed against the real clock.
 */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "outlook", 60);
  if (limited) return limited;
  const q = parseQuery(req, schema);
  if (!q.ok) return q.res;
  const { lat, lon, days, marine, full } = q.data;

  const [fc, rules] = await Promise.all([getForecast(lat, lon, { days, marine: marine === "1" }), getActivityRules()]);
  if (!fc.ok) return jsonError(503, "تعذر جلب بيانات الطقس حالياً. سنحاول مجدداً تلقائياً.", { reason: "provider_unavailable" });

  const outlook = buildOutlook(fc.data, rules, Math.floor(Date.now() / 1000), { trimHours: full === "1" ? undefined : 48 });
  return NextResponse.json(
    { ok: true, outlook },
    { headers: { "Cache-Control": "private, max-age=300" } },
  );
}
