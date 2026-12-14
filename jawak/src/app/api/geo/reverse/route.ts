import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { limitOr429, parseQuery } from "@/lib/api/http";
import { reverseGeocode } from "@/lib/geo/reverse";

const schema = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** GET /api/geo/reverse — coordinates are used for this lookup only and never stored. */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "reverse", 20);
  if (limited) return limited;
  const q = parseQuery(req, schema);
  if (!q.ok) return q.res;
  const result = await reverseGeocode(q.data.lat, q.data.lon);
  return NextResponse.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
}
