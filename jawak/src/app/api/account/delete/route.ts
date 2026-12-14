import { NextResponse, type NextRequest } from "next/server";
import { jsonError, limitOr429 } from "@/lib/api/http";
import { logEvent } from "@/lib/observability/log";
import { getServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

/**
 * POST /api/account/delete — deletes the signed-in user's account. All user tables reference
 * auth.users with ON DELETE CASCADE, so favourites, trips, preferences and history go too.
 */
export async function POST(req: NextRequest) {
  const limited = limitOr429(req, "account-delete", 3);
  if (limited) return limited;
  const sb = await getServerSupabase();
  const admin = getServiceSupabase();
  if (!sb || !admin) return jsonError(503, "الحسابات غير مفعّلة");
  const { data } = await sb.auth.getUser();
  if (!data.user) return jsonError(401, "سجّل الدخول أولاً");
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) {
    logEvent("error", "account.delete_failed", { error: error.message });
    return jsonError(500, "تعذر حذف الحساب، حاول لاحقاً");
  }
  await sb.auth.signOut();
  return NextResponse.json({ ok: true });
}
