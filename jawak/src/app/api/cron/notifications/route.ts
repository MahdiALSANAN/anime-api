import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { getCityByKey } from "@/lib/geo/data";
import { evaluateNotifications } from "@/lib/notifications/rules";
import { logEvent } from "@/lib/observability/log";
import { getActivityRules } from "@/lib/scoring/load";
import { getServiceSupabase } from "@/lib/supabase/server";
import { getForecast } from "@/lib/weather/service";

/**
 * GET /api/cron/notifications — run by a scheduler (e.g. Vercel Cron) with
 * "Authorization: Bearer $CRON_SECRET". Creates in-app notifications only for users who
 * explicitly opted in. Web push / e-mail delivery are not implemented yet.
 */
export async function GET(req: NextRequest) {
  if (!env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const sb = getServiceSupabase();
  if (!sb) return NextResponse.json({ ok: false, error: "supabase not configured" }, { status: 503 });

  const { data: subs, error } = await sb
    .from("notification_subscriptions")
    .select("user_id, city_key, activities")
    .eq("consent", true)
    .limit(5000);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  const rules = await getActivityRules();
  const now = Math.floor(Date.now() / 1000);
  const byCity = new Map<string, { user_id: string; activities: string[] }[]>();
  for (const s of subs ?? []) {
    const list = byCity.get(s.city_key) ?? [];
    list.push({ user_id: s.user_id, activities: s.activities ?? [] });
    byCity.set(s.city_key, list);
  }

  let created = 0;
  for (const [key, users] of byCity) {
    const city = getCityByKey(key);
    if (!city) continue;
    const fc = await getForecast(city.lat, city.lon, { marine: false });
    if (!fc.ok) continue;
    for (const u of users) {
      const items = evaluateNotifications(fc.data, rules, now, { cityKey: key, cityNameAr: city.nameAr, preferredActivities: u.activities });
      if (!items.length) continue;
      const { error: insErr, count } = await sb
        .from("notifications")
        .upsert(
          items.map((n) => ({ user_id: u.user_id, kind: n.kind, title: n.titleAr, body: n.bodyAr, dedupe_key: n.dedupeKey })),
          { onConflict: "user_id,dedupe_key", ignoreDuplicates: true, count: "exact" },
        );
      if (insErr) logEvent("error", "notifications.insert_failed", { error: insErr.message });
      else created += count ?? 0;
    }
  }
  return NextResponse.json({ ok: true, cities: byCity.size, created });
}
