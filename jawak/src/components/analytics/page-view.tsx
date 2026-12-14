"use client";
import { useEffect } from "react";
import { useUserLocation } from "@/components/location/location-store";

/**
 * First-party aggregate page counter (no cookies, no identifiers). Sends only the path and the
 * chosen city key, used for the admin "most used cities" stats.
 */
export function PageViewBeacon({ path }: { path: string }) {
  const loc = useUserLocation();
  const city = loc ? `${loc.country}/${loc.city}` : undefined;
  const ready = loc !== undefined;
  useEffect(() => {
    if (!ready) return;
    const body = JSON.stringify({ path, city });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics/pageview", new Blob([body], { type: "application/json" }));
    else fetch("/api/analytics/pageview", { method: "POST", body, keepalive: true }).catch(() => {});
  }, [path, city, ready]);
  return null;
}
