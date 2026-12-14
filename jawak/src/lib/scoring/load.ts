import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { logEvent } from "@/lib/observability/log";
import { DEFAULT_RULES } from "./rules";
import { mergeRules } from "./schema";
import type { ActivityRule } from "./types";

/**
 * Active scoring rules = defaults merged with admin overrides from Supabase `activity_rules`.
 * Cached for minutes; admins trigger revalidateTag("activity-rules") after editing.
 */
export async function getActivityRules(): Promise<ActivityRule[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("activity-rules");
  if (!isSupabaseConfigured()) return DEFAULT_RULES;
  try {
    const sb = createClient(publicEnv.supabaseUrl!, publicEnv.supabaseAnonKey!, { auth: { persistSession: false } });
    const { data, error } = await sb.from("activity_rules").select("activity_id, rules, enabled");
    if (error) throw error;
    return mergeRules(data ?? []);
  } catch (err) {
    logEvent("warn", "rules.load_failed", { error: err instanceof Error ? err.message : String(err) });
    return DEFAULT_RULES;
  }
}
