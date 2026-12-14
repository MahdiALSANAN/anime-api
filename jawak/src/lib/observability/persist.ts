import { createClient } from "@supabase/supabase-js";
import { addLogSink } from "./log";

/**
 * Persist warn/error events to Supabase `app_logs` (admin dashboard). Only active when the
 * service-role key is configured. Throttled so a provider outage cannot flood the table.
 */
export function enableLogPersistence() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const sb = createClient(url, key, { auth: { persistSession: false } });
  let windowStart = 0;
  let count = 0;
  addLogSink((e) => {
    if (e.level === "info") return;
    const now = Date.parse(e.at);
    if (now - windowStart > 60_000) {
      windowStart = now;
      count = 0;
    }
    if (++count > 30) return;
    void sb.from("app_logs").insert({ level: e.level, event: e.event, data: e.data ?? null }).then(() => undefined);
  });
}
