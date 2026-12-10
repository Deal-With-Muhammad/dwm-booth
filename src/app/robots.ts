import type { MetadataRoute } from "next";
import { SITE_URL } from "@/shared/constants";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/booth" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
