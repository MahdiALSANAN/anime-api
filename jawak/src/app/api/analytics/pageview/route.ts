import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { limitOr429, parseBody } from "@/lib/api/http";
import { getServiceSupabase } from "@/lib/supabase/server";

const schema = z.object({
  path: z.string().max(200).regex(/^\//),
  city: z.string().max(60).regex(/^[a-z]+\/[a-z0-9-]+$/).optional(),
});

/**
 * POST /api/analytics/pageview — first-party, cookie-less, aggregate counter
 * (path + day + optional city key). No IP, no user id, no coordinates are stored.
 */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "pv", 120);
  if (limited) return limited;
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const sb = getServiceSupabase();
  if (sb) {
    const path = b.data.path.split("?")[0].replace(/\/place\/.+$/, "/place/[id]");
    await sb.rpc("increment_page_view", { p_path: path, p_city: b.data.city ?? null });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
