import type { OpenSpace, SpaceCategory } from "@/lib/types";

export interface RoutePreviewMeta {
  src: string;
  caption: string;
  tag: string;
}

const CATEGORY_IMAGE_MAP: Record<SpaceCategory, string> = {
  "Parks and Gardens": "/images/space-park.png",
  Waterfront: "/images/space-waterfront.png",
  "Open Grounds": "/images/space-ground.png",
  "Sports and Recreation": "/images/space-sports.png",
  "Community Spaces": "/images/space-community.png",
  "Event Spaces": "/images/space-event.png",
};

const ROUTE_PREVIEW_MAP: Record<string, RoutePreviewMeta> = {
  "/": {
    src: "/images/hero-commons.png",
    caption: "Global public-space intelligence and live capacity telemetry.",
    tag: "DISCOVER · NETWORK",
  },
  "/explore": {
    src: "/images/space-park.png",
    caption: "Filter 34 verified parks, waterfronts, and open grounds worldwide.",
    tag: "EXPLORE · LIVE MAP",
  },
  "/visits": {
    src: "/images/space-waterfront.png",
    caption: "Manage upcoming open-access plans, timed slots, and day passes.",
    tag: "MY VISITS · PASSES",
  },
  "/community": {
    src: "/images/space-community.png",
    caption: "Crowd-sourced Parkability observations and CivicSignal reports.",
    tag: "COMMUNITY · SIGNALS",
  },
  "/pricing": {
    src: "/images/space-ground.png",
    caption: "Flexible visitor day-pass bundles and operator SaaS tiers.",
    tag: "PRICING · TIERS",
  },
  "/operator": {
    src: "/images/space-event.png",
    caption: "Claim listings, review request queues, and track USD-normalized payouts.",
    tag: "OPERATOR · PORTAL",
  },
  "/profile": {
    src: "/images/space-sports.png",
    caption: "Member credentials, saved spaces, and active subscription status.",
    tag: "PROFILE · ACCOUNT",
  },
  "/admin": {
    src: "/images/hero-commons.png",
    caption: "Platform governance, pending approvals, and system telemetry.",
    tag: "ADMIN · CONSOLE",
  },
};

export function getSpaceImage(
  space: Pick<OpenSpace, "id" | "category" | "images">
): string {
  const first = space.images?.[0]?.trim();
  if (first) {
    return first;
  }
  return CATEGORY_IMAGE_MAP[space.category] ?? "/images/hero-commons.png";
}

export function getRoutePreviewImage(href: string): RoutePreviewMeta {
  const normalized = href.split("?")[0] || "/";
  return (
    ROUTE_PREVIEW_MAP[normalized] ?? {
      src: "/images/hero-commons.png",
      caption: "CommonGround civic infrastructure across global cities.",
      tag: "COMMONGROUND",
    }
  );
}
