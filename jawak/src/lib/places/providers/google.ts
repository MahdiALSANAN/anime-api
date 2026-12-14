import { boundingBox, haversineKm } from "@/lib/geo/distance";
import { getCategory } from "../categories";
import { PlacesError, type Place, type PlaceDetails, type PlacesProvider, type PhotoRef } from "../types";

/**
 * Google Places API (New) — https://developers.google.com/maps/documentation/places/web-service/op-overview
 * Terms that shape this implementation:
 *  - Only place IDs may be stored long-term (favourites store IDs). Other content is fetched
 *    live and NOT persisted or cached server-side.
 *  - Photos are proxied through /api/places/photo so the API key never reaches the browser,
 *    and author attributions are displayed with every photo.
 *  - "Google Maps" attribution is shown wherever Google data is displayed without a Google map.
 * Billing: each request is billed by the highest SKU in the field mask — keep masks minimal.
 */

const BASE = "https://places.googleapis.com/v1";

const LIST_FIELDS_PRO = [
  "id",
  "displayName",
  "shortFormattedAddress",
  "location",
  "primaryType",
  "primaryTypeDisplayName",
  "photos",
  "googleMapsUri",
  "businessStatus",
];
const LIST_FIELDS_ENTERPRISE = [...LIST_FIELDS_PRO, "rating", "userRatingCount", "currentOpeningHours", "priceLevel"];

const DETAIL_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "shortFormattedAddress",
  "location",
  "primaryType",
  "primaryTypeDisplayName",
  "photos",
  "googleMapsUri",
  "businessStatus",
  "rating",
  "userRatingCount",
  "currentOpeningHours",
  "regularOpeningHours",
  "priceLevel",
  "priceRange",
  "websiteUri",
  "internationalPhoneNumber",
  "editorialSummary",
  "outdoorSeating",
  "goodForChildren",
  "goodForGroups",
];

const PRICE: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

interface GMoney {
  currencyCode?: string;
  units?: string;
}

export interface GPlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude: number; longitude: number };
  primaryType?: string;
  primaryTypeDisplayName?: { text: string };
  photos?: { name: string; widthPx?: number; heightPx?: number; authorAttributions?: { displayName: string; uri?: string }[] }[];
  googleMapsUri?: string;
  businessStatus?: Place["businessStatus"];
  rating?: number;
  userRatingCount?: number;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  priceLevel?: string;
  priceRange?: { startPrice?: GMoney; endPrice?: GMoney };
  websiteUri?: string;
  internationalPhoneNumber?: string;
  editorialSummary?: { text: string };
  outdoorSeating?: boolean;
  goodForChildren?: boolean;
  goodForGroups?: boolean;
}

function photoRef(p: NonNullable<GPlace["photos"]>[number]): PhotoRef {
  return {
    ref: p.name,
    width: p.widthPx,
    height: p.heightPx,
    attributions: (p.authorAttributions ?? []).map((a) => ({ name: a.displayName, uri: a.uri })),
  };
}

function priceRangeText(r: GPlace["priceRange"]): string | undefined {
  const s = r?.startPrice;
  const e = r?.endPrice;
  if (!s?.units) return undefined;
  const cur = s.currencyCode ?? "";
  return e?.units ? `${s.units}–${e.units} ${cur}`.trim() : `${s.units}+ ${cur}`.trim();
}

export function mapGooglePlace(g: GPlace, category?: string): PlaceDetails | null {
  if (!g.id || !g.location || !g.displayName?.text) return null;
  const hours = g.regularOpeningHours?.weekdayDescriptions ?? g.currentOpeningHours?.weekdayDescriptions;
  return {
    id: `g:${g.id}`,
    provider: "google",
    name: g.displayName.text,
    lat: g.location.latitude,
    lon: g.location.longitude,
    category,
    typeLabel: g.primaryTypeDisplayName?.text,
    address: g.shortFormattedAddress ?? g.formattedAddress,
    rating: g.rating,
    ratingCount: g.userRatingCount,
    openNow: g.currentOpeningHours?.openNow,
    weekdayHours: hours,
    priceLevel: g.priceLevel ? PRICE[g.priceLevel] : undefined,
    priceRangeText: priceRangeText(g.priceRange),
    photo: g.photos?.[0] ? photoRef(g.photos[0]) : undefined,
    photos: g.photos?.slice(0, 6).map(photoRef),
    mapsUri: g.googleMapsUri,
    website: g.websiteUri,
    phone: g.internationalPhoneNumber,
    outdoorSeating: g.outdoorSeating,
    goodForChildren: g.goodForChildren,
    goodForGroups: g.goodForGroups,
    businessStatus: g.businessStatus,
    editorialSummary: g.editorialSummary?.text,
  };
}

export function createGooglePlacesProvider(apiKey: string | undefined, tier: "pro" | "enterprise"): PlacesProvider {
  const listMask = (tier === "pro" ? LIST_FIELDS_PRO : LIST_FIELDS_ENTERPRISE).map((f) => `places.${f}`).join(",");

  async function post(path: string, body: unknown): Promise<GPlace[]> {
    if (!apiKey) throw new PlacesError("google", "GOOGLE_MAPS_SERVER_KEY is not set");
    const res = await fetch(`${BASE}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": listMask },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(9000),
      cache: "no-store",
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => "");
      throw new PlacesError("google", `HTTP ${res.status} ${msg.slice(0, 200)}`, res.status);
    }
    return ((await res.json()) as { places?: GPlace[] }).places ?? [];
  }

  const withDistance = (places: (Place | null)[], center?: { lat: number; lon: number }) =>
    places
      .filter((p): p is Place => p != null && p.businessStatus !== "CLOSED_PERMANENTLY")
      .map((p) => (center ? { ...p, distanceKm: haversineKm(center, p) } : p));

  return {
    id: "google",
    attribution: { name: "Google Maps", url: "https://maps.google.com" },
    isConfigured: () => Boolean(apiKey),
    supportsCategory: (slug) => Boolean(getCategory(slug)),

    async nearby(q) {
      const cat = getCategory(q.category);
      if (!cat) throw new PlacesError("google", `unknown category ${q.category}`);
      const max = Math.min(20, q.max);
      let raw: GPlace[];
      if (cat.google.includedTypes?.length && q.radiusKm <= 50 && !q.extraText) {
        raw = await post("places:searchNearby", {
          includedTypes: cat.google.includedTypes,
          maxResultCount: max,
          languageCode: "ar",
          rankPreference: q.rank === "distance" ? "DISTANCE" : "POPULARITY",
          locationRestriction: {
            circle: { center: { latitude: q.center.lat, longitude: q.center.lon }, radius: q.radiusKm * 1000 },
          },
        });
      } else {
        const box = boundingBox(q.center, q.radiusKm);
        raw = await post("places:searchText", {
          textQuery: [cat.google.textQuery, q.extraText].filter(Boolean).join(" "),
          pageSize: max,
          languageCode: "ar",
          rankPreference: q.rank === "distance" ? "DISTANCE" : "RELEVANCE",
          locationRestriction: {
            rectangle: {
              low: { latitude: box.low.lat, longitude: box.low.lon },
              high: { latitude: box.high.lat, longitude: box.high.lon },
            },
          },
        });
      }
      return withDistance(raw.map((g) => mapGooglePlace(g, cat.slug)), q.center).filter(
        (p) => (p.distanceKm ?? 0) <= q.radiusKm,
      );
    },

    async text(q) {
      const body: Record<string, unknown> = { textQuery: q.text, pageSize: Math.min(20, q.max), languageCode: "ar" };
      if (q.regionCode) body.regionCode = q.regionCode;
      if (q.center && q.radiusKm) {
        if (q.radiusKm <= 50) {
          body.locationBias = { circle: { center: { latitude: q.center.lat, longitude: q.center.lon }, radius: q.radiusKm * 1000 } };
        } else {
          const box = boundingBox(q.center, q.radiusKm);
          body.locationRestriction = {
            rectangle: { low: { latitude: box.low.lat, longitude: box.low.lon }, high: { latitude: box.high.lat, longitude: box.high.lon } },
          };
        }
      }
      return withDistance((await post("places:searchText", body)).map((g) => mapGooglePlace(g)), q.center);
    },

    async details(id) {
      if (!apiKey) throw new PlacesError("google", "GOOGLE_MAPS_SERVER_KEY is not set");
      const raw = id.startsWith("g:") ? id.slice(2) : id;
      if (!/^[A-Za-z0-9_-]{10,}$/.test(raw)) return null;
      const res = await fetch(`${BASE}/places/${encodeURIComponent(raw)}?languageCode=ar`, {
        headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": DETAIL_FIELDS.join(",") },
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (res.status === 404 || res.status === 400) return null;
      if (!res.ok) throw new PlacesError("google", `HTTP ${res.status}`, res.status);
      return mapGooglePlace((await res.json()) as GPlace);
    },
  };
}

/** Resolve a photo reference to a short-lived Google-hosted URL (no API key in it). */
export async function resolveGooglePhoto(apiKey: string, ref: string, maxWidth: number): Promise<string | null> {
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(ref)) return null;
  const url = `${BASE}/${ref}/media?maxWidthPx=${Math.min(1600, Math.max(100, maxWidth))}&skipHttpRedirect=true`;
  const res = await fetch(url, { headers: { "X-Goog-Api-Key": apiKey }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) return null;
  const json = (await res.json()) as { photoUri?: string };
  return json.photoUri ?? null;
}
