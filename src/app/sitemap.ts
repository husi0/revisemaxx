import type { MetadataRoute } from "next";
import { CURRICULUM, slugify } from "@/lib/curriculum";
import { GRADERS } from "@/lib/graders";
import { appUrl } from "@/lib/settings";

const base = appUrl();

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/subjects", "/practice", "/written", "/planner", "/bridge", "/guides", "/graders", ...GRADERS.map((g) => `/graders/${g.slug}`), "/about", "/calculator", "/focus", "/contact", "/terms", "/privacy", "/cookies"];
  const topics = CURRICULUM.flatMap((s) => [`/subjects/${s.slug}`, ...s.topics.map((t) => `/subjects/${s.slug}/${slugify(t)}`)]);
  return [...pages, ...topics].map((p) => ({ url: base + p }));
}
