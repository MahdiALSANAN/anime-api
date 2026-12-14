import type { LatLon } from "@/lib/geo/types";

export type PlacesProviderId = "google" | "geoapify" | "osm";

export interface PhotoRef {
  /** Provider-specific photo reference; fetched through /api/places/photo (key stays server-side). */
  ref: string;
  attributions: { name: string; uri?: string }[];
  width?: number;
  height?: number;
}

/**
 * Normalised place. Only fields the provider actually returned are set —
 * missing ratings, hours or prices stay undefined and are never estimated.
 */
export interface Place {
  /** Provider-prefixed id, e.g. "g:ChIJ…", "geo:51f0…" or "osm:node/123". */
  id: string;
  provider: PlacesProviderId;
  name: string;
  lat: number;
  lon: number;
  category?: string;
  typeLabel?: string;
  address?: string;
  rating?: number;
  ratingCount?: number;
  openNow?: boolean;
  weekdayHours?: string[];
  /** 0 free … 4 very expensive (Google PRICE_LEVEL_*) */
  priceLevel?: number;
  priceRangeText?: string;
  photo?: PhotoRef;
  mapsUri?: string;
  website?: string;
  phone?: string;
  outdoorSeating?: boolean;
  goodForChildren?: boolean;
  goodForGroups?: boolean;
  businessStatus?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY";
  distanceKm?: number;
  /** Driving duration in seconds — only when computed by a routing API. */
  driveSeconds?: number;
  driveDistanceKm?: number;
}

export interface PlaceDetails extends Place {
  photos?: PhotoRef[];
  editorialSummary?: string;
  reviewsSummaryNote?: string;
}

export interface NearbyQuery {
  center: LatLon;
  radiusKm: number;
  category: string;
  rank: "distance" | "popularity";
  max: number;
  /** Extra Arabic words appended to the text query (e.g. "مطل على البحر"). */
  extraText?: string;
}

export interface TextQuery {
  text: string;
  center?: LatLon;
  radiusKm?: number;
  /** ISO country code for country-wide searches */
  regionCode?: string;
  max: number;
}

export interface PlacesProvider {
  id: PlacesProviderId;
  isConfigured(): boolean;
  supportsCategory(slug: string): boolean;
  nearby(q: NearbyQuery): Promise<Place[]>;
  text(q: TextQuery): Promise<Place[]>;
  details(id: string): Promise<PlaceDetails | null>;
  attribution: { name: string; url: string };
}

export class PlacesError extends Error {
  constructor(
    public provider: string,
    message: string,
    public status?: number,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "PlacesError";
  }
}
