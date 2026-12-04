import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/explorer",
    "/similarity",
    "/qsar",
    "/admet",
    "/explainability",
    "/ranking",
    "/benchmarks",
    "/reports",
    "/methodology",
    "/references",
  ];

  return routes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.7,
  }));
}
