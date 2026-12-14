import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/search", "/admin", "/account", "/auth/", "/favorites", "/trips", "/place/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
