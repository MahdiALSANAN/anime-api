import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseBody } from "@/lib/api/http";
import { getServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

const schema = z.object({
  kind: z.enum(["place_report", "suggestion", "score_feedback"]),
  placeId: z.string().max(320).optional(),
  activity: z.string().max(40).optional(),
  message: z.string().trim().min(3).max(1500),
});

/** POST /api/feedback — reports about a place / suggestions (shown in the admin inbox). */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "feedback", 10, 600);
  if (limited) return limited;
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const sb = getServiceSupabase();
  if (!sb) return jsonError(503, "استقبال البلاغات غير مفعّل حالياً", { reason: "not_configured" });
  const user = (await (await getServerSupabase())?.auth.getUser())?.data.user;
  const { error } = await sb.from("user_feedback").insert({
    kind: b.data.kind,
    place_id: b.data.placeId ?? null,
    topic: b.data.activity ?? null,
    message: b.data.message,
    user_id: user?.id ?? null,
  });
  if (error) return jsonError(500, "تعذر حفظ البلاغ، حاول لاحقاً");
  return NextResponse.json({ ok: true });
}
