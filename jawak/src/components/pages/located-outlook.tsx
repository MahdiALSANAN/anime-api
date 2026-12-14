"use client";
import { useCurrentPoint } from "@/components/location/current-point";
import { DefaultLocationNotice } from "@/components/location/default-notice";
import { LiveOutlook } from "@/components/weather/live-outlook";
import type { Outlook } from "@/lib/outlook";

type Section = "weather" | "score" | "best" | "hourly" | "daily" | "details";

/** LiveOutlook bound to the user's location (or the labelled default). */
export function LocatedOutlook({ sections, children }: { sections: Section[]; children?: (o: Outlook) => React.ReactNode }) {
  const { point, label, isDefault, city } = useCurrentPoint();
  return (
    <>
      {isDefault && city && <DefaultLocationNotice cityName={city.nameAr} />}
      <LiveOutlook point={point} label={label} sections={sections}>
        {children}
      </LiveOutlook>
    </>
  );
}
