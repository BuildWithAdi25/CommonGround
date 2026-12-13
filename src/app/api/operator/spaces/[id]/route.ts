import { NextResponse } from "next/server";
import { formatMoney } from "@/lib/plansData";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  sanitizeEnum,
  sanitizeEnumArray,
  sanitizeNumber,
  sanitizeString,
} from "@/lib/server/sanitize";
import {
  ACTIVITY_CATEGORIES,
  AccessType,
  FACILITY_OPTIONS,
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`op-spaces-patch:${ip}`, 120, 60_000);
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
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;

    const updated = await mutateDb((db) => {
      const idx = db.spaces.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Space not found.");
      }

      const current = db.spaces[idx];
      if (
        session.role !== "admin" &&
        current.ownerUserId !== session.userId
      ) {
        throw new RouteError(
          403,
          "Forbidden: you do not own this space listing."
        );
      }

      const nextAccessType =
        body?.accessType !== undefined
          ? sanitizeEnum(body.accessType, VALID_ACCESS_TYPES, current.accessType)
          : current.accessType;

      const nextCapacity =
        body?.capacity !== undefined
          ? Math.round(
              sanitizeNumber(body.capacity, 5, 5000, current.capacity)
            )
          : current.capacity;

      const nextOccupancy = Math.min(nextCapacity, current.currentOccupancy);

      const nextOpeningHours =
        body?.openingHours !== undefined
          ? sanitizeString(body.openingHours, 80) || current.openingHours
          : current.openingHours;

      const nextDescription =
        body?.description !== undefined
          ? sanitizeString(body.description, 1000) || current.description
          : current.description;

      const nextListingStatus =
        body?.listingStatus === "paused" || body?.listingStatus === "active"
          ? body.listingStatus
          : current.listingStatus ?? "active";

      const nextAmenities = Array.isArray(body?.amenities)
        ? sanitizeEnumArray(body.amenities, FACILITY_OPTIONS, 8)
        : current.amenities;

      const nextActivities = Array.isArray(body?.activities)
        ? sanitizeEnumArray(body.activities, ACTIVITY_CATEGORIES, 10)
        : current.activities;

      let nextCoords = current.coordinates;
      if (body?.coordinates && typeof body.coordinates === "object") {
        const c = body.coordinates as Record<string, unknown>;
        nextCoords = {
          lat: sanitizeNumber(c.lat, -90, 90, current.coordinates.lat),
          lng: sanitizeNumber(c.lng, -180, 180, current.coordinates.lng),
        };
      }

      let nextPricing = { ...current.pricing };
      const hasPricingUpdate =
        (body?.pricing && typeof body.pricing === "object") ||
        body?.baseSlotPrice !== undefined ||
        body?.dayPassPrice !== undefined ||
        body?.isFreeEntry !== undefined ||
        body?.currency !== undefined;

      if (hasPricingUpdate || nextAccessType === "Open Access") {
        const pObj =
          body?.pricing && typeof body.pricing === "object"
            ? (body.pricing as Record<string, unknown>)
            : body;

        const currencyRaw =
          pObj?.currency !== undefined
            ? sanitizeString(pObj.currency, 6).toUpperCase()
            : current.pricing.currency;
        const currency = (VALID_CURRENCIES as readonly string[]).includes(
          currencyRaw
        )
          ? currencyRaw
          : current.pricing.currency;

        let parsedBaseSlotPrice = current.pricing.baseSlotPrice;
        if (pObj?.baseSlotPrice !== undefined) {
          const valid = parseValidPrice(pObj.baseSlotPrice);
          if (valid === null) {
            throw new RouteError(
              400,
              "Pricing values must be non-negative numbers."
            );
          }
          parsedBaseSlotPrice = valid;
        }

        let parsedDayPassPrice = current.pricing.dayPassPrice;
        if (pObj?.dayPassPrice !== undefined) {
          const valid = parseValidPrice(pObj.dayPassPrice);
          if (valid === null) {
            throw new RouteError(
              400,
              "Pricing values must be non-negative numbers."
            );
          }
          parsedDayPassPrice = valid;
        }

        const baseSlotPrice =
          nextAccessType === "Open Access" ? 0 : parsedBaseSlotPrice;
        const dayPassPrice =
          nextAccessType === "Open Access" ? 0 : parsedDayPassPrice;

        const isFreeEntry =
          nextAccessType === "Open Access"
            ? true
            : typeof pObj?.isFreeEntry === "boolean"
            ? pObj.isFreeEntry
            : baseSlotPrice === 0 && dayPassPrice === 0;

        nextPricing = {
          currency,
          baseSlotPrice: isFreeEntry ? 0 : baseSlotPrice,
          dayPassPrice: isFreeEntry ? 0 : dayPassPrice,
          isFreeEntry,
        };
      }

      const nextEntryPrice = nextPricing.isFreeEntry
        ? "Free"
        : formatMoney(
            nextPricing.dayPassPrice || nextPricing.baseSlotPrice,
            nextPricing.currency
          );

      const nextSpace = {
        ...current,
        accessType: nextAccessType,
        capacity: nextCapacity,
        currentOccupancy: nextOccupancy,
        openingHours: nextOpeningHours,
        description: nextDescription,
        listingStatus: nextListingStatus,
        amenities: nextAmenities,
        activities: nextActivities.length > 0 ? nextActivities : current.activities,
        coordinates: nextCoords,
        pricing: nextPricing,
        entryPrice: nextEntryPrice,
      };

      db.spaces[idx] = nextSpace;
      return nextSpace;
    });

    liveBus.publish("space:updated", {
      spaceId: updated.id,
      listingStatus: updated.listingStatus,
      capacity: updated.capacity,
      currentOccupancy: updated.currentOccupancy,
      pricing: updated.pricing,
      entryPrice: updated.entryPrice,
    });

    return withSecurityHeaders(NextResponse.json({ space: updated }), origin);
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
