import { haversineKm } from "@/lib/geo/distance";
import { getCategory } from "../categories";
import { PlacesError, type Place, type PlaceDetails, type PlacesProvider } from "../types";

/**
 * OpenStreetMap via the Overpass API — keyless fallback when Google Places is not configured.
 * Data © OpenStreetMap contributors, ODbL — attribution shown in the UI.
 * OSM has no ratings, review counts, prices or photos: those fields stay empty (never estimated).
 * The public instance (overpass-api.de) is for fair use only; for production traffic set
 * OVERPASS_API_URL to a self-hosted or commercial instance. Results are cached for hours.
 */

const DEFAULT_URL = "https://overpass-api.de/api/interpreter";
const MAX_RADIUS_KM = 50;

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const TYPE_LABEL_AR: Record<string, string> = {
  cafe: "كافيه",
  restaurant: "مطعم",
  beach: "شاطئ",
  park: "منتزه",
  garden: "حديقة",
  hotel: "فندق",
  chalet: "شاليه",
  camp_site: "مخيم",
  museum: "متحف",
  mall: "مول",
  marketplace: "سوق",
  cinema: "سينما",
  bowling_alley: "بولينج",
  theme_park: "مدينة ألعاب",
  water_park: "ألعاب مائية",
  playground: "ألعاب أطفال",
  fort: "قلعة",
  castle: "قلعة",
  marina: "مرسى",
};

export function mapOsmElement(el: OsmElement, category?: string): PlaceDetails | null {
  const t = el.tags ?? {};
  const name = t["name:ar"] || t.name || t["name:en"];
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (!name || lat == null || lon == null) return null;
  const kind = t.amenity || t.leisure || t.tourism || t.shop || t.natural || t.historic;
  const addr = [t["addr:street"], t["addr:city"]].filter(Boolean).join("، ");
  return {
    id: `osm:${el.type}/${el.id}`,
    provider: "osm",
    name,
    lat,
    lon,
    category,
    typeLabel: kind ? TYPE_LABEL_AR[kind] : undefined,
    address: addr || undefined,
    weekdayHours: t.opening_hours ? [t.opening_hours] : undefined,
    website: t.website || t["contact:website"],
    phone: t.phone || t["contact:phone"],
    outdoorSeating: t.outdoor_seating === "yes" ? true : t.outdoor_seating === "no" ? false : undefined,
    mapsUri: `https://www.openstreetmap.org/${el.type}/${el.id}`,
  };
}

/** Build an Overpass QL query for a category around a point. */
export function buildOverpassQuery(filters: string[], lat: number, lon: number, radiusKm: number, limit: number): string {
  const r = Math.round(Math.min(MAX_RADIUS_KM, radiusKm) * 1000);
  const body = filters.map((f) => `nwr${f}(around:${r},${lat.toFixed(5)},${lon.toFixed(5)});`).join("\n  ");
  return `[out:json][timeout:20];\n(\n  ${body}\n);\nout center tags ${Math.min(200, limit * 3)};`;
}

function escapeRegex(s: string) {
  return s.replace(/[\\"^$.|?*+()[\]{}]/g, "\\$&").slice(0, 60);
}

// Public Overpass servers allow about two concurrent queries per IP: queue the rest.
const MAX_CONCURRENT = 2;
let active = 0;
const waiting: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export function createOsmProvider(url = DEFAULT_URL, userAgent = "JAWAK/1.0"): PlacesProvider {
  async function run(query: string): Promise<OsmElement[]> {
    return withSlot(async () => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": userAgent, Accept: "application/json" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new PlacesError("osm", `HTTP ${res.status}`, res.status);
      return ((await res.json()) as { elements?: OsmElement[] }).elements ?? [];
    });
  }

  const finish = (els: OsmElement[], center: { lat: number; lon: number } | undefined, category: string | undefined, max: number, radiusKm?: number) => {
    const seen = new Set<string>();
    return els
      .map((e) => mapOsmElement(e, category))
      .filter((p): p is Place => {
        if (!p) return false;
        const key = `${p.name}|${p.lat.toFixed(3)}|${p.lon.toFixed(3)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((p) => (center ? { ...p, distanceKm: haversineKm(center, p) } : p))
      .filter((p) => radiusKm == null || (p.distanceKm ?? 0) <= radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
      .slice(0, max);
  };

  return {
    id: "osm",
    attribution: { name: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright" },
    isConfigured: () => true,
    supportsCategory: (slug) => (getCategory(slug)?.osm.length ?? 0) > 0,

    async nearby(q) {
      const cat = getCategory(q.category);
      if (!cat || !cat.osm.length) return [];
      const radius = Math.min(MAX_RADIUS_KM, q.radiusKm);
      const els = await run(buildOverpassQuery(cat.osm, q.center.lat, q.center.lon, radius, q.max));
      return finish(els, q.center, cat.slug, q.max, radius);
    },

    async text(q) {
      const name = escapeRegex(q.text.trim());
      if (!name || !q.center) return [];
      const r = Math.round(Math.min(MAX_RADIUS_KM, q.radiusKm ?? 25) * 1000);
      const query = `[out:json][timeout:20];\nnwr["name"~"${name}",i](around:${r},${q.center.lat.toFixed(5)},${q.center.lon.toFixed(5)});\nout center tags ${q.max * 3};`;
      return finish(await run(query), q.center, undefined, q.max);
    },

    async details(id) {
      const m = /^osm:(node|way|relation)\/(\d+)$/.exec(id);
      if (!m) return null;
      const els = await run(`[out:json][timeout:15];\n${m[1]}(${m[2]});\nout center tags;`);
      return els[0] ? mapOsmElement(els[0]) : null;
    },
  };
}
