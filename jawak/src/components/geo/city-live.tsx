"use client";
import { NearbyPlaces } from "@/components/places/nearby-places";
import { SectionHeader } from "@/components/ui/primitives";
import { LiveOutlook } from "@/components/weather/live-outlook";
import type { LatLon } from "@/lib/geo/types";
import type { Outlook } from "@/lib/outlook";
import { outlookWeatherContext } from "@/lib/places/suitability";

export function CityLive({ point, label, initial, coastal }: { point: LatLon; label: string; initial: Outlook | null; coastal: boolean }) {
  return (
    <>
      <LiveOutlook point={point} label={label} initial={initial} sections={["weather", "score", "hourly", "daily", "best"]}>
        {(outlook) => (
          <section aria-labelledby="city-places-title">
            <SectionHeader id="city-places-title" title={`أماكن في ${label} وما حولها`} icon="MapPin" subtitle="نتائج حقيقية حسب المسافة من مركز المدينة" />
            <NearbyPlaces
              center={point}
              categories={coastal ? ["beaches", "cafes", "parks", "restaurants", "corniche", "malls"] : ["cafes", "parks", "restaurants", "gardens", "malls", "walking-tracks"]}
              initialRadius={25}
              weather={outlookWeatherContext(outlook)}
            />
          </section>
        )}
      </LiveOutlook>
    </>
  );
}
