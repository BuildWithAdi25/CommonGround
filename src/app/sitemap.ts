import type { MetadataRoute } from "next";
import { SEED_SPACES } from "@/lib/spacesData";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const staticRoutes = [
    "",
    "/explore",
    "/pricing",
    "/visits",
    "/community",
    "/parkability",
    "/civicsignal",
    "/profile",
    "/privacy",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));

  const spaceRoutes = SEED_SPACES.map((space) => ({
    url: `${baseUrl}/spaces/${space.id}`,
    lastModified: new Date(),
  }));

  return [...staticRoutes, ...spaceRoutes];
}
