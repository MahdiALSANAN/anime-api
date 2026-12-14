"use client";
import clsx from "clsx";
import Link from "next/link";
import { useMemo } from "react";
import { openLocationDialog } from "@/components/location/location-dialog";
import { useUserLocation } from "@/components/location/location-store";
import { NearbyPlaces } from "@/components/places/nearby-places";
import { AdSlot } from "@/components/ads/ad-slot";
import { ActivityChips } from "./activity-chips";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, Card, Notice, SectionHeader } from "@/components/ui/primitives";
import { LiveOutlook } from "@/components/weather/live-outlook";
import { getCapital, getCity, nearbyCities } from "@/lib/geo/data";
import { formatDistanceAr } from "@/lib/geo/distance";
import { cityPath } from "@/lib/geo/urls";
import type { Outlook } from "@/lib/outlook";
import type { WeatherContext } from "@/lib/places/suitability";

const DEFAULT_CITY = getCapital("saudi")!;

export function weatherContext(outlook: Outlook): WeatherContext {
  return { now: Object.fromEntries(outlook.scores.map((s) => [s.activity, s])), bestStartHour: outlook.bestStartHour };
}

/** Home sections 3–11: everything that depends on the user's location. */
export function HomeLive() {
  const loc = useUserLocation();
  const city = loc ? getCity(loc.country, loc.city) : DEFAULT_CITY;
  const point = loc === undefined ? null : loc ? { lat: loc.lat, lon: loc.lon } : { lat: DEFAULT_CITY.lat, lon: DEFAULT_CITY.lon };
  const label = loc ? (loc.label ?? city?.nameAr) : `${DEFAULT_CITY.nameAr} (افتراضي)`;
  const near = useMemo(() => (city ? nearbyCities(city, 160, 6) : []), [city]);

  return (
    <div className="space-y-12">
      {loc === null && (
        <Notice icon="MapPin">
          نعرض الآن طقس {DEFAULT_CITY.nameAr} كمثال.{" "}
          <button onClick={openLocationDialog} className="font-semibold underline">
            حدد موقعك
          </button>{" "}
          لتحصل على الطقس والأماكن القريبة منك فعلياً.
        </Notice>
      )}

      <LiveOutlook point={point} label={label}>
        {(outlook) => {
          const wx = weatherContext(outlook);
          const general = outlook.scores.find((s) => s.activity === "general")?.score ?? null;
          const badWeather = general != null && general < 50;
          return (
            <>
              <AdSlot slot="after-weather" />

              {/* 6. Discover by activity */}
              <section aria-labelledby="chips-title">
                <SectionHeader id="chips-title" title="اكتشف حسب نشاطك" icon="Compass" />
                <ActivityChips />
              </section>

              {/* 7. Nearby places */}
              <section aria-labelledby="nearby-title">
                <SectionHeader id="nearby-title" title="أماكن قريبة منك" icon="MapPin" subtitle={`حول ${label ?? "موقعك"} — المسافة محسوبة بالإحداثيات الفعلية`} action={<Link href="/places" className="text-sm font-semibold text-sky-600 hover:underline dark:text-sky-300">كل التصنيفات</Link>} />
                <NearbyPlaces center={point} categories={["cafes", "parks", "beaches", "restaurants", "walking-tracks", "malls"]} weather={wx} />
              </section>

              {/* 8. Smart recommendations */}
              <section aria-labelledby="smart-title">
                <SectionHeader id="smart-title" title="اقتراحات جوّك الذكية" icon="Sparkles" subtitle="مبنية على الطقس الحالي وتوقعات الساعات القادمة" />
                <div className="grid gap-3 md:grid-cols-2">
                  {outlook.messages.map((m, i) => {
                    const inner = (
                      <Card className={clsx("flex h-full items-start gap-3 p-4", m.href && "transition-shadow hover:shadow-[var(--shadow-lift)]")}>
                        <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", m.tone === "good" ? "bg-teal-100 text-teal-600 dark:bg-teal-600/20 dark:text-teal-300" : m.tone === "warn" ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" : "bg-sky-100 text-sky-600 dark:bg-navy-700 dark:text-sky-300")}>
                          <Icon name={m.icon} className="size-5" />
                        </span>
                        <p className="text-sm font-medium leading-relaxed text-ink">{m.textAr}</p>
                      </Card>
                    );
                    return m.href ? <Link key={i} href={m.href}>{inner}</Link> : <div key={i}>{inner}</div>;
                  })}
                  <Card className="flex flex-col justify-between gap-3 bg-gradient-to-br from-navy-800 to-sky-700 p-4 text-white md:col-span-2 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-bold">اقترح لي طلعة</p>
                      <p className="text-sm text-sky-100">حدد عدد الأشخاص والميزانية والمسافة، ونقترح لك 3 إلى 5 خيارات حقيقية تناسب الجو.</p>
                    </div>
                    <ButtonLink href="/suggest" variant="secondary" className="shrink-0">
                      <Icon name="Sparkles" className="size-4" /> ابدأ الآن
                    </ButtonLink>
                  </Card>
                </div>
              </section>

              {/* 9. Best places in your city */}
              <section aria-labelledby="top-title">
                <SectionHeader id="top-title" title={`أفضل الأماكن في ${city?.nameAr ?? "مدينتك"}`} icon="Star" subtitle="مرتبة حسب الشعبية والتقييمات كما يقدمها مزود البيانات" />
                <NearbyPlaces center={point} categories={["cafes", "restaurants", "parks", "entertainment-centers", "museums"]} initialRadius={25} rank="popularity" weather={wx} />
              </section>

              <AdSlot slot="between-places" />

              {/* 10. Indoor places when the weather is bad */}
              <section aria-labelledby="indoor-title">
                <SectionHeader
                  id="indoor-title"
                  title={badWeather ? "الجو غير مناسب للخارج؟ هذه أماكن داخلية" : "أماكن داخلية لأي وقت"}
                  icon="Building2"
                  subtitle={badWeather ? "اخترناها لأن تقييم الخروج الحالي منخفض" : "مولات وترفيه داخلي ومتاحف — مفيدة في ساعات الحر أو الغبار"}
                />
                <NearbyPlaces center={point} categories={["malls", "entertainment-centers", "cinemas", "museums", "bowling"]} initialRadius={25} weather={wx} />
              </section>
            </>
          );
        }}
      </LiveOutlook>

      {/* 11. Nearby cities */}
      {near.length > 0 && (
        <section aria-labelledby="near-cities-title">
          <SectionHeader id="near-cities-title" title="وجهات تستحق الزيارة في المدن القريبة" icon="Route" subtitle={`مدن قريبة من ${city?.nameAr} — اطّلع على طقسها وأماكنها`} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {near.map(({ city: c, distanceKm: km }) => (
              <Link key={c.slug} href={cityPath(c)} className="group">
                <Card className="flex items-center justify-between gap-2 p-4 transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                  <div>
                    <p className="font-semibold text-ink">{c.nameAr}</p>
                    <p className="num text-xs text-muted">{formatDistanceAr(km)} تقريباً (خط مستقيم)</p>
                  </div>
                  <Icon name="ChevronLeft" className="size-4 text-muted" />
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
