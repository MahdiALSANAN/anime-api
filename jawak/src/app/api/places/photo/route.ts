import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseQuery } from "@/lib/api/http";
import { env } from "@/lib/env";
import { resolveGooglePhoto } from "@/lib/places/providers/google";

const schema = z.object({ ref: z.string().max(600), w: z.coerce.number().int().min(100).max(1600).default(640) });

/**
 * GET /api/places/photo?ref=places/…/photos/…&w=640
 * Redirects to Google's short-lived photo URL so the API key never reaches the browser.
 */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "photo", 120);
  if (limited) return limited;
  const q = parseQuery(req, schema);
  if (!q.ok) return q.res;
  if (!env.GOOGLE_MAPS_SERVER_KEY) return jsonError(503, "الصور غير متاحة");
  const uri = await resolveGooglePhoto(env.GOOGLE_MAPS_SERVER_KEY, q.data.ref, q.data.w);
  if (!uri) return jsonError(404, "الصورة غير متاحة");
  return NextResponse.redirect(uri, { status: 302, headers: { "Cache-Control": "private, max-age=600" } });
}
