import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseQuery } from "@/lib/api/http";
import { placeDetails } from "@/lib/places/service";

const schema = z.object({ id: z.string().regex(/^(g:[A-Za-z0-9_-]{10,300}|geo:[0-9a-f]{20,400}|osm:(node|way|relation)\/\d{1,15})$/) });

export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "details", 60);
  if (limited) return limited;
  const q = parseQuery(req, schema);
  if (!q.ok) return q.res;
  try {
    const { place, attribution } = await placeDetails(q.data.id);
    if (!place) return jsonError(404, "لم يتم العثور على المكان أو أن الخدمة غير مفعلة");
    return NextResponse.json({ ok: true, place, attribution }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError(502, "تعذر جلب تفاصيل المكان حالياً");
  }
}
