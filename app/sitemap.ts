import type { MetadataRoute } from "next";
import { listPublishedEditions } from "@/lib/db/queries";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
  const editions = await listPublishedEditions(60);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "hourly", priority: 1.0 },
    { url: `${siteUrl}/day`, changeFrequency: "daily", priority: 0.7 },
    { url: `${siteUrl}/communities`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/about/sources`, changeFrequency: "monthly", priority: 0.5 },
  ];

  const editionRoutes: MetadataRoute.Sitemap = editions.map((e) => ({
    url: `${siteUrl}/day/${e.date}`,
    lastModified: e.published_at ?? undefined,
    changeFrequency: "never",
    priority: 0.6,
  }));

  return [...staticRoutes, ...editionRoutes];
}
