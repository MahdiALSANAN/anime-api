import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseBody } from "@/lib/api/http";
import { drivingMatrix, routesEnabled } from "@/lib/maps/routes";

const point = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });
const schema = z.object({ origin: point, destinations: z.array(point).min(1).max(20) });

/** POST /api/places/eta — driving times from Google Routes API (only when enabled). */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "eta", 15);
  if (limited) return limited;
  if (!routesEnabled()) return jsonError(503, "حساب مدة الوصول غير مفعّل", { reason: "not_configured" });
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const rows = await drivingMatrix(b.data.origin, b.data.destinations);
  if (!rows) return jsonError(502, "تعذر حساب مدة الوصول حالياً");
  return NextResponse.json({ ok: true, rows }, { headers: { "Cache-Control": "no-store" } });
}
