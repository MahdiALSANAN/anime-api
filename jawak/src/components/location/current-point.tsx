"use client";
import { getCapital, getCity } from "@/lib/geo/data";
import type { City } from "@/lib/geo/types";
import { useUserLocation } from "./location-store";

const DEFAULT_CITY = getCapital("saudi")!;

/**
 * The point pages use: the user's chosen location, or a clearly-labelled default.
 * `point` is null while the stored location is still loading.
 */
export function useCurrentPoint() {
  const loc = useUserLocation();
  const city: City | undefined = loc ? getCity(loc.country, loc.city) : loc === null ? DEFAULT_CITY : undefined;
  const point = loc === undefined ? null : loc ? { lat: loc.lat, lon: loc.lon } : { lat: DEFAULT_CITY.lat, lon: DEFAULT_CITY.lon };
  const label = loc ? (loc.label ?? city?.nameAr ?? "موقعك") : loc === null ? `${DEFAULT_CITY.nameAr} (افتراضي)` : undefined;
  return { loc, city, point, label, isDefault: loc === null };
}
