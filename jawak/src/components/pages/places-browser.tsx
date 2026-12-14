"use client";
import { useSearchParams } from "next/navigation";
import { useCurrentPoint } from "@/components/location/current-point";
import { DefaultLocationNotice } from "@/components/location/default-notice";
import { NearbyPlaces } from "@/components/places/nearby-places";
import { Badge } from "@/components/ui/primitives";
import { useOutlook } from "@/lib/client/hooks";
import { getCityByKey } from "@/lib/geo/data";
import { outlookWeatherContext } from "@/lib/places/suitability";
import { describeWeatherCode } from "@/lib/weather/codes";
import { formatTemp } from "@/lib/format";

/** Places for the user's location (or ?city=country/slug), with weather tags. */
export function PlacesBrowser({ categories, rank = "distance" }: { categories: string[]; rank?: "distance" | "popularity" }) {
  const sp = useSearchParams();
  const override = sp.get("city") ? getCityByKey(sp.get("city")!) : undefined;
  const current = useCurrentPoint();
  const point = override ? { lat: override.lat, lon: override.lon } : current.point;
  const label = override ? override.nameAr : current.label;
  const { outlook } = useOutlook(point);
  const general = outlook?.scores.find((s) => s.activity === "general");

  return (
    <div>
      {!override && current.isDefault && current.city && <DefaultLocationNotice cityName={current.city.nameAr} />}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span>حول: <strong className="text-ink">{label ?? "…"}</strong></span>
        {outlook && (
          <Badge tone="info">
            {formatTemp(outlook.forecast.current.temperature)} · {describeWeatherCode(outlook.forecast.current.weatherCode).ar}
            {general && ` · تقييم الطلعة ${general.score}`}
          </Badge>
        )}
      </div>
      <NearbyPlaces center={point} categories={categories} weather={outlook ? outlookWeatherContext(outlook) : null} max={16} rank={rank} initialRadius={override ? 25 : 10} />
    </div>
  );
}
