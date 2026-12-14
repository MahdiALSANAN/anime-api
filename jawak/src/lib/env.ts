import "server-only";
import { z } from "zod";

/**
 * Server-side environment. Secrets live ONLY here (never NEXT_PUBLIC_*).
 * Every integration is optional: when a key is missing the feature reports
 * itself as "not configured" instead of pretending to work.
 */
const schema = z.object({
  SITE_URL: z.string().url().optional(),

  // Weather
  WEATHER_PROVIDER: z.enum(["open-meteo", "weatherapi"]).default("open-meteo"),
  WEATHER_FALLBACK_PROVIDER: z.enum(["open-meteo", "weatherapi", "none"]).default("none"),
  OPEN_METEO_API_KEY: z.string().min(1).optional(),
  WEATHERAPI_KEY: z.string().min(1).optional(),

  // Places / Maps (server key — restrict by API + IP in Google Cloud Console)
  PLACES_PROVIDER: z.enum(["google", "geoapify", "osm", "auto"]).default("auto"),
  GEOAPIFY_API_KEY: z.string().min(1).optional(),
  GOOGLE_MAPS_SERVER_KEY: z.string().min(1).optional(),
  GOOGLE_PLACES_FIELD_TIER: z.enum(["pro", "enterprise"]).default("enterprise"),
  GOOGLE_ROUTES_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  OVERPASS_API_URL: z.string().url().optional(),

  // Supabase (service role is only used by admin/cron server code)
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  // Contact form delivery (optional)
  CONTACT_WEBHOOK_URL: z.string().url().optional(),

  // Cron endpoints (notifications) — shared secret
  CRON_SECRET: z.string().min(16).optional(),
});

function readEnv() {
  const parsed = schema.safeParse(
    Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v === "" ? undefined : v])),
  );
  if (!parsed.success) {
    console.error("[env] invalid environment:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid server environment variables. See .env.example");
  }
  return parsed.data;
}

export const env = readEnv();

export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

export function siteUrl(): string {
  return (env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
