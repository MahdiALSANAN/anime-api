export type CountrySlug = "saudi" | "uae" | "kuwait" | "bahrain" | "qatar" | "oman";

export interface Country {
  slug: CountrySlug;
  iso2: string;
  nameAr: string;
  nameArFull: string;
  nameEn: string;
  timezone: string;
  /** nested: /country/region/city — flat: /country/city */
  cityUrlStyle: "nested" | "flat";
  capitalCity: string;
}

export interface Region {
  slug: string;
  country: CountrySlug;
  nameAr: string;
  nameEn: string;
  isoCode: string | null;
}

export interface City {
  slug: string;
  country: CountrySlug;
  region: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
  coastal: boolean;
  timezone: string;
  population: number | null;
  /** csc = Countries States Cities Database (ODbL); editorial = corrected/added by JAWAK editors */
  coordSource: "csc" | "editorial";
}

export interface LatLon {
  lat: number;
  lon: number;
}

/** The location the user is currently browsing with. */
export interface UserLocation extends LatLon {
  source: "gps" | "manual";
  country: CountrySlug;
  region: string;
  city: string;
  /** Display label, e.g. district name from reverse geocoding (if available). */
  label?: string;
  district?: string;
}
