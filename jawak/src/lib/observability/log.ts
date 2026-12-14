/**
 * Minimal structured logger. Writes JSON lines to stdout/stderr (collected by Vercel /
 * any log drain) and, for errors, optionally persists to Supabase `app_logs`
 * (see lib/observability/persist.ts). Never log secrets or precise user coordinates.
 */
type Level = "info" | "warn" | "error";

type Sink = (entry: { level: Level; event: string; data?: Record<string, unknown>; at: string }) => void;

const sinks: Sink[] = [];

export function addLogSink(sink: Sink) {
  sinks.push(sink);
}

export function logEvent(level: Level, event: string, data?: Record<string, unknown>) {
  // performance.* is not treated as request-time IO by Cache Components, so logging stays safe in prerenders.
  const entry = { level, event, data, at: new Date(performance.timeOrigin + performance.now()).toISOString() };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (process.env.NODE_ENV !== "test") console.log(line);
  for (const s of sinks) {
    try {
      s(entry);
    } catch {}
  }
}
