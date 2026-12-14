import { haversineKm } from "@/lib/geo/distance";
import type { City, LatLon } from "@/lib/geo/types";
import { multiStopDirectionsUrl } from "@/lib/maps/links";
import { getCategory } from "@/lib/places/categories";
import type { Place } from "@/lib/places/types";
import { bestWindowsForDate, type TimeWindow } from "@/lib/scoring/best-time";
import { getDefaultRule } from "@/lib/scoring/rules";
import type { ActivityId, ActivityRule } from "@/lib/scoring/types";
import type { Forecast, WeatherDay } from "@/lib/weather/types";

export type TripType = "beach" | "nature" | "family" | "entertainment" | "culture" | "shopping" | "food" | "camping";
export type DurationType = "day" | "weekend" | "multi";

export interface TripInput {
  origin: City;
  destination: City;
  date: string; // YYYY-MM-DD (local)
  startTime: string; // HH:MM
  durationType: DurationType;
  days: number;
  tripType: TripType;
  people: number;
  budget: "any" | "low" | "medium" | "high";
}

export const TRIP_TYPES: { id: TripType; labelAr: string; activity: ActivityId; categories: string[]; indoorFallback: string[] }[] = [
  { id: "beach", labelAr: "بحر وشواطئ", activity: "beach", categories: ["beaches", "corniche", "marine-activities"], indoorFallback: ["malls", "museums"] },
  { id: "nature", labelAr: "طبيعة ومشي", activity: "walking", categories: ["parks", "nature-reserves", "walking-tracks"], indoorFallback: ["museums", "malls"] },
  { id: "family", labelAr: "عائلية", activity: "family_outing", categories: ["parks", "playgrounds", "entertainment-centers"], indoorFallback: ["entertainment-centers", "malls"] },
  { id: "entertainment", labelAr: "ترفيه", activity: "general", categories: ["amusement-parks", "entertainment-centers", "bowling"], indoorFallback: ["entertainment-centers", "bowling", "cinemas"] },
  { id: "culture", labelAr: "ثقافة وتراث", activity: "general", categories: ["museums", "historical-sites", "heritage-sites"], indoorFallback: ["museums"] },
  { id: "shopping", labelAr: "تسوق", activity: "general", categories: ["malls", "traditional-souqs", "markets"], indoorFallback: ["malls"] },
  { id: "food", labelAr: "كافيهات ومطاعم", activity: "outdoor_seating", categories: ["cafes", "bakeries-desserts", "seaview-restaurants"], indoorFallback: ["cafes"] },
  { id: "camping", labelAr: "تخييم وبر", activity: "camping", categories: ["campsites", "nature-reserves"], indoorFallback: ["malls"] },
];

export function tripTypeInfo(id: TripType) {
  return TRIP_TYPES.find((t) => t.id === id)!;
}

/** Categories the orchestrator should fetch for a trip. */
export function tripCategories(input: Pick<TripInput, "tripType" | "durationType" | "days" | "budget">): string[] {
  const t = tripTypeInfo(input.tripType);
  const food = input.tripType === "family" ? ["family-restaurants", "restaurants"] : ["restaurants"];
  const multiDay = input.durationType !== "day" || input.days > 1;
  const lodging = !multiDay ? [] : input.tripType === "camping" ? ["campsites"] : input.budget === "high" ? ["resorts", "hotels"] : ["hotels", "chalets"];
  return [...new Set([...t.categories, ...t.indoorFallback, ...food, ...lodging])];
}

export function tripDates(input: Pick<TripInput, "date" | "durationType" | "days">): string[] {
  const n = input.durationType === "day" ? 1 : input.durationType === "weekend" ? 2 : Math.min(7, Math.max(2, input.days));
  const start = Date.parse(`${input.date}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(start + i * 86400000).toISOString().slice(0, 10));
}

export interface PlanStop {
  time: string; // "HH:MM" suggestion
  kind: "activity" | "meal" | "lodging";
  labelAr: string;
  place: Place | null;
  noteAr?: string;
}

export interface PlanDay {
  date: string;
  weather: WeatherDay | null;
  windows: TimeWindow[];
  outdoorOk: boolean | null;
  stops: PlanStop[];
  directionsUrl: string | null;
}

export interface TripPlan {
  input: { origin: string; destination: string; date: string; startTime: string; durationType: DurationType; tripType: TripType; people: number; budget: string };
  distanceKm: number;
  drive: { durationSeconds: number; distanceKm: number | null } | null;
  forecastUntil: string | null;
  days: PlanDay[];
  departureAdviceAr: string;
  lodging: Place[];
  notesAr: string[];
  attribution: { name: string; url: string }[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

function localHHMM(epoch: number, off: number) {
  const d = new Date((epoch + off) * 1000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Order stops by nearest neighbour from a start point (simple, transparent routing order). */
export function orderByProximity(start: LatLon, places: Place[]): Place[] {
  const rest = [...places];
  const out: Place[] = [];
  let cur = start;
  while (rest.length) {
    let bi = 0;
    let bd = Infinity;
    rest.forEach((p, i) => {
      const d = haversineKm(cur, p);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const [next] = rest.splice(bi, 1);
    out.push(next);
    cur = next;
  }
  return out;
}

export function buildTripPlan(
  input: TripInput,
  ctx: {
    forecast: Forecast | null;
    places: Record<string, Place[]>;
    drive: { durationSeconds: number; distanceKm: number | null } | null;
    rules?: ActivityRule[];
    attribution: { name: string; url: string }[];
  },
): TripPlan {
  const type = tripTypeInfo(input.tripType);
  const rule = ctx.rules?.find((r) => r.id === type.activity) ?? getDefaultRule(type.activity)!;
  const dates = tripDates(input);
  const off = ctx.forecast?.location.utcOffsetSeconds ?? 0;
  const forecastUntil = ctx.forecast?.daily.at(-1)?.date ?? null;
  const used = new Set<string>();
  const notes: string[] = [];

  const pick = (cats: string[]): Place | null => {
    for (const c of cats) {
      const p = (ctx.places[c] ?? []).find((x) => !used.has(x.id) && x.businessStatus !== "CLOSED_TEMPORARILY");
      if (p) {
        used.add(p.id);
        return { ...p, category: p.category ?? c };
      }
    }
    return null;
  };

  const food = input.tripType === "family" ? ["family-restaurants", "restaurants"] : ["restaurants"];
  const arrivalMin = toMin(input.startTime) + (ctx.drive ? Math.ceil(ctx.drive.durationSeconds / 60) : 0);

  const days: PlanDay[] = dates.map((date, dayIdx) => {
    const weather = ctx.forecast?.daily.find((d) => d.date === date) ?? null;
    const best = ctx.forecast && weather ? bestWindowsForDate(ctx.forecast, rule, date, 7, 22, 2) : null;
    const windows = best?.windows ?? [];
    const outdoorEnv = type.categories.some((c) => {
      const env = getCategory(c)?.environment;
      return env === "outdoor" || env === "mixed";
    });
    const outdoorOk = best ? windows.length > 0 : null;
    const actCats = outdoorEnv && outdoorOk === false ? type.indoorFallback : type.categories;
    if (outdoorEnv && outdoorOk === false) notes.push(`${date}: الطقس المتوقع غير مناسب للأنشطة الخارجية، لذلك اقترحنا بدائل داخلية`);

    const sortedWindows = [...windows].sort((a, b) => a.startEpoch - b.startEpoch);
    const slotA = sortedWindows[0] ? localHHMM(sortedWindows[0].startEpoch, off) : "10:00";
    const slotB = sortedWindows[1] ? localHHMM(sortedWindows[1].startEpoch, off) : sortedWindows[0] && toMin(slotA) >= 15 * 60 ? "10:00" : "17:00";
    const candidates: { time: string; kind: PlanStop["kind"]; labelAr: string; cats: string[] }[] = [
      { time: slotA, kind: "activity", labelAr: "نشاط", cats: actCats },
      { time: "13:30", kind: "meal", labelAr: "غداء", cats: food },
      { time: slotB, kind: "activity", labelAr: "نشاط", cats: actCats },
      { time: "20:30", kind: "meal", labelAr: "عشاء", cats: input.tripType === "food" ? ["cafes", ...food] : food },
    ];
    const stops: PlanStop[] = candidates
      .filter((c) => dayIdx > 0 || toMin(c.time) >= arrivalMin)
      .sort((a, b) => toMin(a.time) - toMin(b.time))
      .map((c) => {
        const place = pick(c.cats);
        return {
          time: c.time,
          kind: c.kind,
          labelAr: c.labelAr,
          place,
          noteAr: place ? undefined : "لم نجد مكاناً مناسباً من مزود البيانات لهذه الفترة",
        };
      });

    const real = stops.map((s) => s.place).filter((p): p is Place => p != null);
    const startPoint = dayIdx === 0 ? input.origin : input.destination;
    return {
      date,
      weather,
      windows,
      outdoorOk,
      stops,
      directionsUrl: real.length ? multiStopDirectionsUrl(startPoint, real) : null,
    };
  });

  const lodgingCats = tripCategories(input).filter((c) => ["hotels", "chalets", "resorts", "campsites"].includes(c));
  const lodging = dates.length > 1 ? lodgingCats.flatMap((c) => (ctx.places[c] ?? []).slice(0, 3).map((p) => ({ ...p, category: c }))) : [];

  const distanceKm = Math.round(haversineKm(input.origin, input.destination));
  let departureAdviceAr: string;
  const firstWindow = days[0]?.windows.slice().sort((a, b) => a.startEpoch - b.startEpoch)[0];
  if (!days[0]?.weather) {
    departureAdviceAr = forecastUntil
      ? `توقعات الطقس لتاريخ الرحلة غير متاحة بعد (التوقعات الحالية تغطي حتى ${forecastUntil}). أعد التخطيط قبل موعد الرحلة بأيام.`
      : "تعذر جلب توقعات الطقس للوجهة حالياً.";
  } else if (firstWindow && ctx.drive) {
    const startMin = toMin(localHHMM(firstWindow.startEpoch, off));
    const leave = Math.max(0, startMin - Math.ceil(ctx.drive.durationSeconds / 60) - 15);
    departureAdviceAr = `أفضل فترة للنشاط في الوجهة تبدأ ${localHHMM(firstWindow.startEpoch, off)}؛ مدة القيادة المحسوبة نحو ${Math.round(ctx.drive.durationSeconds / 60)} دقيقة، لذا يناسبك الانطلاق قرابة ${toHHMM(leave - (leave % 15))}.`;
  } else if (firstWindow) {
    departureAdviceAr = `أفضل فترة للنشاط في الوجهة: ${localHHMM(firstWindow.startEpoch, off)} – ${localHHMM(firstWindow.endEpoch, off)}. خطط انطلاقك للوصول قبلها (مدة القيادة غير محسوبة — استخدم زر الاتجاهات).`;
  } else {
    departureAdviceAr = "لا توجد فترة مثالية للأنشطة الخارجية في يوم الانطلاق حسب التوقعات؛ اقترحنا أماكن داخلية.";
  }

  if (!ctx.drive) notes.push(`المسافة ${distanceKm} كم مسافة مستقيمة تقريبية بين المدينتين، وليست مسافة الطريق.`);
  notes.push("الأوقات في الجدول اقتراحات مبنية على توقعات الطقس، وتحقق من ساعات عمل الأماكن قبل الذهاب.");

  return {
    input: {
      origin: `${input.origin.country}/${input.origin.slug}`,
      destination: `${input.destination.country}/${input.destination.slug}`,
      date: input.date,
      startTime: input.startTime,
      durationType: input.durationType,
      tripType: input.tripType,
      people: input.people,
      budget: input.budget,
    },
    distanceKm,
    drive: ctx.drive,
    forecastUntil,
    days,
    departureAdviceAr,
    lodging,
    notesAr: notes,
    attribution: ctx.attribution,
  };
}
