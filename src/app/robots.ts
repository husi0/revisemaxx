import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/settings";

const base = appUrl();

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/mistakes", "/practice/run", "/profile", "/reset", "/welcome"] }, sitemap: `${base}/sitemap.xml` };
}
