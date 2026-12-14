"use client";
import { z } from "zod";
import { createLocalStore, useLocalStore } from "@/lib/client/local-store";
import { roundCoord } from "@/lib/geo/distance";
import type { City, UserLocation } from "@/lib/geo/types";

const schema = z.object({
  lat: z.number(),
  lon: z.number(),
  source: z.enum(["gps", "manual"]),
  country: z.enum(["saudi", "uae", "kuwait", "bahrain", "qatar", "oman"]),
  region: z.string(),
  city: z.string(),
  label: z.string().optional(),
  district: z.string().optional(),
});

export const locationStore = createLocalStore<UserLocation>("jawak.location.v1", (raw) => {
  const r = schema.safeParse(raw);
  return r.success ? r.data : null;
});

/** undefined = still loading from storage, null = no location chosen yet. */
export function useUserLocation() {
  return useLocalStore(locationStore);
}

export function setManualLocation(city: City) {
  locationStore.set({ lat: city.lat, lon: city.lon, source: "manual", country: city.country, region: city.region, city: city.slug, label: city.nameAr });
}

/**
 * GPS location: the precise point is kept in memory for this session only; what is saved on the
 * device is rounded to ~1 km. It is never sent to JAWAK's database.
 */
export function setGpsLocation(loc: UserLocation) {
  locationStore.set(loc, { ...loc, lat: roundCoord(loc.lat), lon: roundCoord(loc.lon) });
}

export function clearLocation() {
  locationStore.set(null);
}

export type GeoErrorCode = "denied" | "unavailable" | "timeout" | "unsupported" | "outside" | "network";

export const GEO_ERROR_AR: Record<GeoErrorCode, string> = {
  denied: "لم يتم السماح بالوصول إلى موقعك. يمكنك اختيار مدينتك يدوياً.",
  unavailable: "تعذر تحديد موقعك حالياً. حاول مرة أخرى أو اختر مدينتك يدوياً.",
  timeout: "استغرق تحديد الموقع وقتاً طويلاً. حاول مجدداً أو اختر مدينتك يدوياً.",
  unsupported: "متصفحك لا يدعم تحديد الموقع. اختر مدينتك يدوياً.",
  outside: "يبدو أن موقعك خارج دول الخليج التي يغطيها جوّك حالياً. اختر مدينة يدوياً.",
  network: "تعذر الاتصال بالخادم لتحديد مدينتك. تحقق من الاتصال وحاول مجدداً.",
};

/** Ask the browser for the position, then resolve the nearest catalogue city on the server. */
export async function detectLocation(): Promise<{ ok: true; location: UserLocation } | { ok: false; code: GeoErrorCode }> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return { ok: false, code: "unsupported" };
  const pos = await new Promise<GeolocationPosition | GeolocationPositionError>((resolve) =>
    navigator.geolocation.getCurrentPosition(resolve, resolve, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }),
  );
  if (!("coords" in pos)) {
    return { ok: false, code: pos.code === 1 ? "denied" : pos.code === 3 ? "timeout" : "unavailable" };
  }
  const { latitude: lat, longitude: lon } = pos.coords;
  try {
    const res = await fetch(`/api/geo/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`);
    const json = (await res.json()) as { ok: boolean; result?: { inCoverage: boolean; city: City | null; district?: string; locality?: string } };
    if (!json.ok || !json.result) return { ok: false, code: "network" };
    const { city, district, locality, inCoverage } = json.result;
    if (!inCoverage || !city) return { ok: false, code: "outside" };
    const label = district ? `${district}، ${locality ?? city.nameAr}` : (locality ?? city.nameAr);
    return { ok: true, location: { lat, lon, source: "gps", country: city.country, region: city.region, city: city.slug, label, district } };
  } catch {
    return { ok: false, code: "network" };
  }
}
