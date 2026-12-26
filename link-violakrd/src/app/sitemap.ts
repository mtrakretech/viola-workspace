import type { MetadataRoute } from "next";
import { listProfiles } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const pages = await listProfiles().catch(() => []);
  return [
    { url: site, changeFrequency: "weekly", priority: 1 },
    ...pages.filter(page => page.slug !== "default" && !page.address?.ready).map(page => ({ url: `${site}/${page.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
