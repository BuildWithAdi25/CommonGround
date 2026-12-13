import crypto from "crypto";
import { NextResponse } from "next/server";
import { formatMoney, getPlanById } from "@/lib/plansData";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  isValidHexColor,
  sanitizeEnum,
  sanitizeEnumArray,
  sanitizeNumber,
  sanitizeString,
} from "@/lib/server/sanitize";
import {
  ACTIVITY_CATEGORIES,
  AccessType,
  AvailabilitySlot,
  FACILITY_OPTIONS,
  OpenSpace,
  ReservableResource,
  SPACE_CATEGORIES,
} from "@/lib/types";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const VALID_CURRENCIES = ["USD", "INR", "GBP", "SGD", "JPY", "EUR", "AUD"] as const;
const VALID_ACCESS_TYPES: readonly AccessType[] = [
  "Open Access",
  "Reservable",
  "Request Based",
];

function parseValidPrice(input: unknown): number | null {
  if (input === null || input === "" || typeof input === "boolean") return null;
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(100_000, Math.round(n * 100) / 100);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`op-spaces:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 }
      ),
      origin
    );
  }

  const session = await getSessionUser();
  if (!session) {
    return withSecurityHeaders(
      NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      origin
    );
  }
  if (session.role !== "operator" && session.role !== "admin") {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Forbidden: Operator or Admin access required." },
        { status: 403 }
      ),
      origin
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = sanitizeString(body?.name, 120);
    const city = sanitizeString(body?.city, 80);
    const country = sanitizeString(body?.country, 80) || undefined;
    const locality = sanitizeString(body?.locality, 100) || city;
    const address = sanitizeString(body?.address, 200);
    const description = sanitizeString(body?.description, 1000);
    const openingHours =
      sanitizeString(body?.openingHours, 80) || "06:00 – 20:00";

    if (!name || !city || !address || !description) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error:
              "Name, city, address, and description are required to create a space.",
          },
          { status: 400 }
        ),
        origin
      );
    }

    const category = sanitizeEnum(
      body?.category,
      SPACE_CATEGORIES,
      "Parks and Gardens"
    );
    const accessType = sanitizeEnum(
      body?.accessType,
      VALID_ACCESS_TYPES,
      "Reservable"
    );

    const rawColor = sanitizeString(body?.accentColor, 10);
    const accentColor = isValidHexColor(rawColor) ? rawColor : "#7A0404";

    const amenities = sanitizeEnumArray(body?.amenities, FACILITY_OPTIONS, 8);
    const rawActivities = sanitizeEnumArray(
      body?.activities,
      ACTIVITY_CATEGORIES,
      10
    );
    const activities =
      rawActivities.length > 0 ? rawActivities : [ACTIVITY_CATEGORIES[0]];

    const accessibilityHighlights = Array.isArray(body?.accessibilityHighlights)
      ? body.accessibilityHighlights
          .map((item) => sanitizeString(item, 120))
          .filter(Boolean)
          .slice(0, 6)
      : ["Verified operator listing"];

    const coordsObj =
      body?.coordinates && typeof body.coordinates === "object"
        ? (body.coordinates as Record<string, unknown>)
        : body;
    const lat = sanitizeNumber(coordsObj?.lat, -90, 90, 18.5204);
    const lng = sanitizeNumber(coordsObj?.lng, -180, 180, 73.8567);

    const capacity = Math.round(sanitizeNumber(body?.capacity, 5, 5000, 100));

    const pricingObj =
      body?.pricing && typeof body.pricing === "object"
        ? (body.pricing as Record<string, unknown>)
        : body;
    const currencyRaw = sanitizeString(pricingObj?.currency, 6).toUpperCase();
    const currency = (VALID_CURRENCIES as readonly string[]).includes(
      currencyRaw
    )
      ? currencyRaw
      : "USD";

    let parsedBaseSlotPrice = 0;
    if (pricingObj?.baseSlotPrice !== undefined) {
      const valid = parseValidPrice(pricingObj.baseSlotPrice);
      if (valid === null) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "Pricing values must be non-negative numbers." },
            { status: 400 }
          ),
          origin
        );
      }
      parsedBaseSlotPrice = valid;
    }

    let parsedDayPassPrice = 0;
    if (pricingObj?.dayPassPrice !== undefined) {
      const valid = parseValidPrice(pricingObj.dayPassPrice);
      if (valid === null) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "Pricing values must be non-negative numbers." },
            { status: 400 }
          ),
          origin
        );
      }
      parsedDayPassPrice = valid;
    }

    const baseSlotPrice =
      accessType === "Open Access" ? 0 : parsedBaseSlotPrice;
    const dayPassPrice = accessType === "Open Access" ? 0 : parsedDayPassPrice;
    const isFreeEntry =
      accessType === "Open Access"
        ? true
        : typeof pricingObj?.isFreeEntry === "boolean"
        ? pricingObj.isFreeEntry
        : baseSlotPrice === 0 && dayPassPrice === 0;

    const entryPrice = isFreeEntry
      ? "Free"
      : formatMoney(dayPassPrice || baseSlotPrice, currency);

    const result = await mutateDb((db) => {
      if (session.role !== "admin") {
        const opSub = db.subscriptions.find(
          (s) =>
            s.userId === session.userId &&
            s.audience === "operator" &&
            s.status === "active"
        );
        const opPlan = opSub ? getPlanById(opSub.planId) : undefined;
        const maxListings = opPlan ? opPlan.maxListings : 2;
        const ownedCount = db.spaces.filter(
          (s) => s.ownerUserId === session.userId
        ).length;
        if (ownedCount >= maxListings) {
          throw new RouteError(
            403,
            `Listing limit reached (${maxListings} spaces) for your current operator plan.`
          );
        }
      }

      const nowIso = new Date().toISOString();
      const baseSlug = slugify(name) || "space";
      const id = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`;

      const space: OpenSpace = {
        id,
        name,
        category,
        city,
        ...(country ? { country } : {}),
        locality,
        address,
        coordinates: { lat, lng },
        description,
        images: [],
        accentColor,
        amenities,
        activities,
        openingHours,
        entryPrice,
        accessType,
        verificationStatus: "Verified Operator",
        accessibilityHighlights,
        capacity,
        currentOccupancy: 0,
        occupancyUpdatedAt: nowIso,
        pricing: {
          currency,
          baseSlotPrice: isFreeEntry ? 0 : baseSlotPrice,
          dayPassPrice: isFreeEntry ? 0 : dayPassPrice,
          isFreeEntry,
        },
        ownerUserId: session.userId,
        listingStatus: "active",
        isDemo: false,
      };

      db.spaces.unshift(space);

      let resource: ReservableResource | undefined;
      if (accessType === "Reservable" || accessType === "Request Based") {
        const resCap = Math.min(capacity, Math.max(10, Math.floor(capacity / 2)));
        resource = {
          id: `res-${id}`,
          spaceId: id,
          name: `${name} — Main Slot`,
          resourceType:
            accessType === "Request Based" ? "Event Zone" : "Reservable Area",
          capacity: resCap,
          openingHours,
          bookingDurationRules: "1 to 3 hours per slot",
          isActive: true,
          isDemo: false,
        };
        db.resources.push(resource);

        const defaultSlots: AvailabilitySlot[] = [
          {
            id: `slot-${id}-1`,
            resourceId: resource.id,
            date: "daily",
            startTime: "08:00",
            endTime: "11:00",
            capacity: resCap,
            remainingCapacity: resCap,
            status: "Available",
            isDemo: false,
          },
          {
            id: `slot-${id}-2`,
            resourceId: resource.id,
            date: "daily",
            startTime: "16:00",
            endTime: "19:00",
            capacity: resCap,
            remainingCapacity: resCap,
            status: "Available",
            isDemo: false,
          },
        ];
        db.slots.push(...defaultSlots);
      }

      return { space, resource };
    });

    liveBus.publish("space:updated", {
      spaceId: result.space.id,
      listingStatus: result.space.listingStatus,
      capacity: result.space.capacity,
      currentOccupancy: result.space.currentOccupancy,
      pricing: result.space.pricing,
      entryPrice: result.space.entryPrice,
    });

    return withSecurityHeaders(
      NextResponse.json(result, { status: 201 }),
      origin
    );
  } catch (err) {
    if (err instanceof RouteError) {
      return withSecurityHeaders(
        NextResponse.json({ error: err.message }, { status: err.status }),
        origin
      );
    }
    return withSecurityHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 }),
      origin
    );
  }
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
