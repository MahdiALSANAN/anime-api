import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { limitOr429 } from "@/lib/api/http";
import { placesStatus } from "@/lib/places/service";
import { weatherProvidersStatus } from "@/lib/weather/service";

/** GET /api/health — configuration status (no secrets). Live probes run from the admin dashboard. */
export async function GET(req: NextRequest) {
  const limited = limitOr429(req, "health", 30);
  if (limited) return limited;
  return NextResponse.json(
    {
      ok: true,
      weather: weatherProvidersStatus(),
      places: placesStatus(),
      supabase: isSupabaseConfigured(),
      maps: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY),
      adsense: Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
