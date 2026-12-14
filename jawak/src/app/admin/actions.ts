"use server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { ACTIVITY_IDS } from "@/lib/scoring/rules";
import { activityRuleOverrideSchema } from "@/lib/scoring/schema";
import { getServerSupabase, requireAdmin } from "@/lib/supabase/server";

/**
 * Admin mutations. Every action re-verifies the admin role on the server (requireAdmin) and
 * writes through the user's own session, so the database RLS policies (is_admin()) apply too.
 */
export type ActionResult = { ok: boolean; message: string };

async function adminClient() {
  const admin = await requireAdmin();
  if (!admin) return null;
  const sb = await getServerSupabase();
  return sb ? { sb, admin } : null;
}

export async function saveActivityRule(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const ctx = await adminClient();
  if (!ctx) return { ok: false, message: "غير مصرح" };
  const activity = String(fd.get("activity"));
  if (!(ACTIVITY_IDS as readonly string[]).includes(activity)) return { ok: false, message: "نشاط غير معروف" };
  const raw = String(fd.get("rules") ?? "").trim();
  const enabled = fd.get("enabled") === "on";
  if (!raw) {
    const { error } = await ctx.sb.from("activity_rules").delete().eq("activity_id", activity);
    revalidateTag("activity-rules", "max");
    return error ? { ok: false, message: error.message } : { ok: true, message: "حُذف التخصيص وعادت القواعد الافتراضية" };
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, message: "JSON غير صالح" };
  }
  const parsed = activityRuleOverrideSchema.safeParse(json);
  if (!parsed.success) return { ok: false, message: `قواعد غير صالحة: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}` };
  const { error } = await ctx.sb
    .from("activity_rules")
    .upsert({ activity_id: activity, rules: parsed.data, enabled, updated_by: ctx.admin.userId, updated_at: new Date().toISOString() }, { onConflict: "activity_id" });
  if (error) return { ok: false, message: error.message };
  revalidateTag("activity-rules", "max");
  return { ok: true, message: "حُفظت القواعد وستُطبق خلال دقائق" };
}

export async function toggleAdSlot(fd: FormData) {
  const ctx = await adminClient();
  if (!ctx) return;
  const id = z.string().max(40).parse(fd.get("id"));
  await ctx.sb.from("ad_slots").update({ enabled: fd.get("enabled") === "1", updated_at: new Date().toISOString() }).eq("id", id);
}

export async function setFeedbackStatus(fd: FormData) {
  const ctx = await adminClient();
  if (!ctx) return;
  const id = z.coerce.number().int().parse(fd.get("id"));
  const status = z.enum(["new", "in_progress", "done", "rejected"]).parse(fd.get("status"));
  await ctx.sb.from("user_feedback").update({ status }).eq("id", id);
}

const editorial = z.object({
  kind: z.enum(["city_intro", "guide", "page"]),
  key: z.string().regex(/^[a-z0-9/-]{2,80}$/),
  title_ar: z.string().trim().min(2).max(160),
  body_ar: z.string().trim().min(10).max(20000),
  status: z.enum(["draft", "published"]),
});

export async function saveEditorial(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const ctx = await adminClient();
  if (!ctx) return { ok: false, message: "غير مصرح" };
  const p = editorial.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) return { ok: false, message: `بيانات غير صالحة: ${p.error.issues[0]?.path.join(".")}` };
  const { error } = await ctx.sb
    .from("editorial_content")
    .upsert({ ...p.data, updated_by: ctx.admin.userId, updated_at: new Date().toISOString() }, { onConflict: "kind,key" });
  if (error) return { ok: false, message: error.message };
  revalidateTag("editorial", "max");
  return { ok: true, message: "حُفظ المحتوى" };
}
