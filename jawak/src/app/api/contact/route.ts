import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, limitOr429, parseBody } from "@/lib/api/http";
import { env } from "@/lib/env";
import { logEvent } from "@/lib/observability/log";
import { getServiceSupabase } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  topic: z.enum(["general", "suggestion", "report", "business", "privacy"]),
  message: z.string().trim().min(10).max(3000),
  /** honeypot — must stay empty */
  website: z.string().max(0).optional(),
});

/** POST /api/contact — stored in Supabase `user_feedback` and/or forwarded to CONTACT_WEBHOOK_URL. */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "contact", 5, 600);
  if (limited) return limited;
  const b = await parseBody(req, schema);
  if (!b.ok) return b.res;
  const { website, ...msg } = b.data;
  if (website) return NextResponse.json({ ok: true }); // bot

  let delivered = false;
  const sb = getServiceSupabase();
  if (sb) {
    const { error } = await sb.from("user_feedback").insert({ kind: "contact", topic: msg.topic, name: msg.name, email: msg.email, message: msg.message });
    if (!error) delivered = true;
    else logEvent("error", "contact.store_failed", { error: error.message });
  }
  if (env.CONTACT_WEBHOOK_URL) {
    try {
      const res = await fetch(env.CONTACT_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(msg), signal: AbortSignal.timeout(6000) });
      delivered ||= res.ok;
    } catch (err) {
      logEvent("error", "contact.webhook_failed", { error: err instanceof Error ? err.message : String(err) });
    }
  }
  if (!delivered) return jsonError(503, "خدمة التواصل غير مفعّلة حالياً. راسلنا عبر البريد المذكور في الصفحة.", { reason: "not_configured" });
  return NextResponse.json({ ok: true });
}
