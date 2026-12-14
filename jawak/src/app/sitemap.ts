import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { COUNTRIES } from "@/lib/geo/data";
import { allGeoSubPaths } from "@/lib/geo/urls";
import { CATEGORIES, GROUPS } from "@/lib/places/categories";

/** Public, indexable pages only (search, favourites, account, admin and place details are excluded). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const u = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]) => ({ url: `${base}${path}`, priority, changeFrequency });
  const staticPages = [
    u("/", 1, "hourly"),
    u("/weather", 0.9, "hourly"),
    u("/best-time", 0.9, "hourly"),
    u("/outdoor-score", 0.9, "hourly"),
    u("/places", 0.8, "weekly"),
    u("/map", 0.6, "weekly"),
    u("/suggest", 0.7, "monthly"),
    u("/plan", 0.7, "monthly"),
    u("/about", 0.3, "yearly"),
    u("/contact", 0.3, "yearly"),
    u("/privacy", 0.2, "yearly"),
    u("/terms", 0.2, "yearly"),
    u("/cookies", 0.2, "yearly"),
  ];
  const countries = COUNTRIES.map((c) => u(`/${c.slug}`, 0.8, "hourly"));
  const geo = allGeoSubPaths().map(({ country, path }) => u(`/${country}/${path.join("/")}`, path.length > 1 ? 0.7 : 0.6, "hourly"));
  const places = [...GROUPS.map((g) => g.slug), ...CATEGORIES.map((c) => c.slug)].map((s) => u(`/places/${s}`, 0.6, "weekly"));
  return [...staticPages, ...countries, ...geo, ...places];
}
