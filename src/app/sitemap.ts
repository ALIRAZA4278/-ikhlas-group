import type { MetadataRoute } from "next";
import { programs, site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/about", "/programs", "/admissions", "/faculty", "/management", "/campus-life", "/contact", "/apply", "/privacy"];
  return [
    ...paths.map((p) => ({ url: `${site.url}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...programs.map((p) => ({ url: `${site.url}/programs/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
  ];
}
