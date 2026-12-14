import { haversineKm } from "@/lib/geo/distance";
import { getCategory } from "../categories";
import { PlacesError, type Place, type PlaceDetails, type PlacesProvider } from "../types";

/**
 * Geoapify Places API (https://apidocs.geoapify.com/docs/places/) — OpenStreetMap data behind a
 * keyed, rate-limited API. Used when no Google key is set, because the public Overpass servers
 * are not reliable from cloud hosts.
 * Terms: OpenStreetMap attribution is always required and Geoapify attribution is mandatory on the
 * Free plan; results may be cached/stored. Like OSM, there are no ratings, prices or photos.
 * The API key is a server secret (query parameter), never sent to the browser.
 */

const BASE = "https://api.geoapify.com/v2";
const MAX_RADIUS_M = 50_000;
const MAX_CONCURRENT = 3;

interface CategoryMap {
  categories: string[];
  /** Keep only places whose details confirm the attribute (e.g. outdoor seating). */
  require?: (p: GeoapifyProperties) => boolean;
}

const hasOutdoorSeating = (p: GeoapifyProperties) =>
  p.facilities?.outdoor_seating === true || p.datasource?.raw?.outdoor_seating === "yes";

/** Our category slug → Geoapify category keys (verbatim from the Supported categories list). */
export const GEOAPIFY_CATEGORIES: Record<string, CategoryMap> = {
  cafes: { categories: ["catering.cafe"] },
  restaurants: { categories: ["catering.restaurant"] },
  "outdoor-seating": { categories: ["catering.cafe", "catering.restaurant"], require: hasOutdoorSeating },
  "bakeries-desserts": {
    categories: ["commercial.food_and_drink.bakery", "commercial.food_and_drink.confectionery", "catering.ice_cream", "catering.cafe.dessert"],
  },
  beaches: { categories: ["beach"] },
  gardens: { categories: ["leisure.park.garden"] },
  parks: { categories: ["leisure.park"] },
  "nature-reserves": { categories: ["leisure.park.nature_reserve", "natural.protected_area", "national_park"] },
  mountains: { categories: ["natural.mountain.peak"] },
  "amusement-parks": { categories: ["entertainment.theme_park", "entertainment.activity_park"] },
  "water-parks": { categories: ["entertainment.water_park"] },
  bowling: { categories: ["entertainment.bowling_alley"] },
  cinemas: { categories: ["entertainment.cinema"] },
  "entertainment-centers": { categories: ["entertainment.amusement_arcade", "entertainment.activity_park", "entertainment.miniature_golf"] },
  "escape-rooms": { categories: ["entertainment.escape_game"] },
  sports: { categories: ["sport.sports_centre"] },
  "marine-activities": { categories: ["maritime.marina", "rental.boat", "sport.dive_centre"] },
  playgrounds: { categories: ["leisure.playground"] },
  hotels: { categories: ["accommodation.hotel"] },
  "serviced-apartments": { categories: ["accommodation.apartment"] },
  chalets: { categories: ["accommodation.chalet"] },
  campsites: { categories: ["camping.camp_site"] },
  malls: { categories: ["commercial.shopping_mall"] },
  markets: { categories: ["commercial.marketplace"] },
  museums: { categories: ["entertainment.museum"] },
  "historical-sites": {
    categories: ["tourism.sights.archaeological_site", "tourism.sights.ruines", "tourism.sights.memorial.monument", "tourism.sights.fort", "tourism.sights.castle"],
  },
  forts: { categories: ["tourism.sights.fort", "tourism.sights.castle"] },
  "heritage-sites": { categories: ["heritage"] },
  "tourist-attractions": { categories: ["tourism.attraction"] },
};

/** Broad leisure categories used for name searches. */
const TEXT_SEARCH_CATEGORIES = [
  "catering",
  "entertainment",
  "leisure",
  "beach",
  "tourism",
  "heritage",
  "accommodation",
  "commercial.shopping_mall",
  "commercial.marketplace",
];

export interface GeoapifyProperties {
  name?: string;
  formatted?: string;
  address_line1?: string;
  address_line2?: string;
  street?: string;
  city?: string;
  lat?: number;
  lon?: number;
  categories?: string[];
  distance?: number;
  place_id?: string;
  opening_hours?: string;
  website?: string;
  contact?: { phone?: string };
  facilities?: { outdoor_seating?: boolean };
  name_international?: Record<string, string>;
  datasource?: { sourcename?: string; raw?: Record<string, unknown> & { osm_type?: string; osm_id?: number } };
}

interface Geometry {
  type?: string;
  coordinates?: unknown;
}

interface FeatureCollection {
  features?: { properties?: GeoapifyProperties; geometry?: Geometry }[];
}

/** A representative point for a feature whose properties lack lat/lon (Place Details returns geometry). */
export function geometryPoint(g: Geometry | undefined): { lat: number; lon: number } | undefined {
  if (!g?.coordinates) return undefined;
  const pts: number[][] = [];
  const walk = (c: unknown) => {
    if (Array.isArray(c) && c.length >= 2 && typeof c[0] === "number" && typeof c[1] === "number") pts.push(c as number[]);
    else if (Array.isArray(c)) c.forEach(walk);
  };
  walk(g.coordinates);
  if (!pts.length) return undefined;
  const lon = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const lat = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return { lat, lon };
}

const TYPE_LABEL_AR: [string, string][] = [
  ["catering.cafe", "كافيه"],
  ["catering.restaurant", "مطعم"],
  ["catering.ice_cream", "آيس كريم"],
  ["commercial.food_and_drink.bakery", "مخبز"],
  ["commercial.food_and_drink.confectionery", "حلويات"],
  ["beach", "شاطئ"],
  ["leisure.park.garden", "حديقة"],
  ["leisure.park.nature_reserve", "محمية"],
  ["leisure.park", "منتزه"],
  ["leisure.playground", "ألعاب أطفال"],
  ["natural.protected_area", "محمية"],
  ["natural.mountain.peak", "قمة جبل"],
  ["entertainment.theme_park", "مدينة ألعاب"],
  ["entertainment.water_park", "ألعاب مائية"],
  ["entertainment.bowling_alley", "بولينج"],
  ["entertainment.cinema", "سينما"],
  ["entertainment.museum", "متحف"],
  ["entertainment.escape_game", "غرفة هروب"],
  ["entertainment", "ترفيه"],
  ["accommodation.hotel", "فندق"],
  ["accommodation.apartment", "شقق فندقية"],
  ["accommodation.chalet", "شاليه"],
  ["camping.camp_site", "مخيم"],
  ["commercial.shopping_mall", "مول"],
  ["commercial.marketplace", "سوق"],
  ["maritime.marina", "مرسى"],
  ["tourism.sights.fort", "قلعة"],
  ["tourism.sights.castle", "قلعة"],
  ["tourism.sights", "معلم"],
  ["tourism.attraction", "معلم سياحي"],
  ["sport.sports_centre", "مركز رياضي"],
];

function typeLabel(categories: string[] | undefined): string | undefined {
  if (!categories?.length) return undefined;
  for (const [key, label] of TYPE_LABEL_AR) {
    if (categories.some((c) => c === key || c.startsWith(`${key}.`))) return label;
  }
  return undefined;
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export function mapGeoapifyProperties(p: GeoapifyProperties, category?: string): PlaceDetails | null {
  const raw = p.datasource?.raw ?? {};
  const name = str(raw["name:ar"]) || str(p.name_international?.ar) || str(p.name) || str(raw["name:en"]);
  if (!name || !p.place_id || typeof p.lat !== "number" || typeof p.lon !== "number") return null;
  const address = [p.street, p.city].filter(Boolean).join("، ") || str(p.address_line2);
  const outdoor =
    p.facilities?.outdoor_seating ?? (raw.outdoor_seating === "yes" ? true : raw.outdoor_seating === "no" ? false : undefined);
  const osmType = str(raw.osm_type);
  const osmUrl =
    osmType && typeof raw.osm_id === "number"
      ? `https://www.openstreetmap.org/${{ n: "node", w: "way", r: "relation" }[osmType] ?? osmType}/${Math.abs(raw.osm_id)}`
      : undefined;
  return {
    id: `geo:${p.place_id}`,
    provider: "geoapify",
    name,
    lat: p.lat,
    lon: p.lon,
    category,
    typeLabel: typeLabel(p.categories),
    address: address || undefined,
    weekdayHours: str(p.opening_hours) ? [p.opening_hours!.trim()] : undefined,
    website: str(p.website) || str(raw.website),
    phone: str(p.contact?.phone) || str(raw.phone),
    outdoorSeating: outdoor,
    mapsUri: osmUrl,
  };
}

/** Small in-process limiter so bursts (trip planner = several categories) stay within the rate limit. */
function limiter(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((resolve) => queue.push(resolve));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      queue.shift()?.();
    }
  };
}

export function buildPlacesUrl(
  apiKey: string,
  opts: { categories: string[]; lat: number; lon: number; radiusM: number; limit: number; name?: string },
): string {
  const params = new URLSearchParams({
    categories: opts.categories.join(","),
    conditions: "named",
    filter: `circle:${opts.lon.toFixed(5)},${opts.lat.toFixed(5)},${Math.round(Math.min(MAX_RADIUS_M, opts.radiusM))}`,
    bias: `proximity:${opts.lon.toFixed(5)},${opts.lat.toFixed(5)}`,
    limit: String(Math.max(1, Math.min(100, opts.limit))),
    lang: "ar",
  });
  if (opts.name) params.set("name", opts.name);
  params.set("apiKey", apiKey);
  return `${BASE}/places?${params}`;
}

export function createGeoapifyProvider(apiKey: string | undefined): PlacesProvider {
  const slot = limiter(MAX_CONCURRENT);

  async function get(url: string): Promise<FeatureCollection> {
    return slot(async () => {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
      if (!res.ok) throw new PlacesError("geoapify", `HTTP ${res.status}`, res.status);
      return (await res.json()) as FeatureCollection;
    });
  }

  const finish = (
    fc: FeatureCollection,
    center: { lat: number; lon: number } | undefined,
    category: string | undefined,
    max: number,
    keep?: (p: GeoapifyProperties) => boolean,
  ): Place[] => {
    const seen = new Set<string>();
    return (fc.features ?? [])
      .map((f) => f.properties)
      .filter((p): p is GeoapifyProperties => Boolean(p) && (!keep || keep(p!)))
      .map((p) => mapGeoapifyProperties(p, category))
      .filter((p): p is PlaceDetails => {
        if (!p) return false;
        const key = `${p.name}|${p.lat.toFixed(3)}|${p.lon.toFixed(3)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((p) => (center ? { ...p, distanceKm: haversineKm(center, p) } : p))
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
      .slice(0, max);
  };

  return {
    id: "geoapify",
    attribution: { name: "Powered by Geoapify · © OpenStreetMap contributors", url: "https://www.geoapify.com/" },
    isConfigured: () => Boolean(apiKey),
    supportsCategory: (slug) => Boolean(GEOAPIFY_CATEGORIES[slug] && getCategory(slug)),

    async nearby(q) {
      const map = GEOAPIFY_CATEGORIES[q.category];
      if (!apiKey || !map) return [];
      // Fetch extra rows when a post-filter (outdoor seating) will drop some of them.
      const limit = map.require ? Math.min(100, q.max * 6) : Math.min(100, q.max * 2);
      const url = buildPlacesUrl(apiKey, { categories: map.categories, lat: q.center.lat, lon: q.center.lon, radiusM: q.radiusKm * 1000, limit });
      return finish(await get(url), q.center, q.category, q.max, map.require);
    },

    async text(q) {
      const name = q.text.trim().slice(0, 60);
      if (!apiKey || !name || !q.center) return [];
      const url = buildPlacesUrl(apiKey, {
        categories: TEXT_SEARCH_CATEGORIES,
        lat: q.center.lat,
        lon: q.center.lon,
        radiusM: (q.radiusKm ?? 25) * 1000,
        limit: q.max * 2,
        name,
      });
      return finish(await get(url), q.center, undefined, q.max);
    },

    async details(id) {
      const m = /^geo:([0-9a-f]{20,400})$/.exec(id);
      if (!apiKey || !m) return null;
      const params = new URLSearchParams({ id: m[1], lang: "ar", apiKey });
      const fc = await get(`${BASE}/place-details?${params}`);
      const feature = fc.features?.[0];
      const props = feature?.properties;
      if (!props) return null;
      const pt = typeof props.lat === "number" && typeof props.lon === "number" ? undefined : geometryPoint(feature.geometry);
      return mapGeoapifyProperties({ ...props, ...pt, place_id: props.place_id ?? m[1] });
    },
  };
}
