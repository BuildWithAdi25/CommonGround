import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb, readDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  getLocalTodayDateStr,
  isValidDateStr,
  isValidTimeStr,
  sanitizeEnum,
  sanitizeString,
} from "@/lib/server/sanitize";
import { ACTIVITY_CATEGORIES, Booking, PaymentStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function redactBooking(booking: Booking): Booking {
  const { userId: _uid, operatorNote: _note, ...rest } = booking;
  void _uid;
  void _note;
  return {
    ...rest,
    visitorDetails: {
      name: booking.visitorDetails?.name || "Visitor",
    },
  };
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const { searchParams } = new URL(req.url);
  const spaceId = sanitizeString(searchParams.get("spaceId"), 80);
  const scope = sanitizeString(searchParams.get("scope"), 20) || "all";

  const session = await getSessionUser();
  if (scope === "mine" && !session) {
    return withSecurityHeaders(
      NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      origin
    );
  }

  const db = readDb();
  const spaceOwnerById = new Map<string, string | undefined>(
    db.spaces.map((s) => [s.id, s.ownerUserId])
  );

  let bookings = db.bookings;
  if (spaceId) {
    bookings = bookings.filter((b) => b.spaceId === spaceId);
  }

  if (scope === "mine" && session) {
    bookings = bookings.filter((b) => b.userId === session.userId);
    return withSecurityHeaders(NextResponse.json({ bookings }), origin);
  }

  if (!session) {
    return withSecurityHeaders(
      NextResponse.json({ bookings: bookings.map(redactBooking) }),
      origin
    );
  }

  if (session.role === "admin") {
    return withSecurityHeaders(NextResponse.json({ bookings }), origin);
  }

  const scopedBookings = bookings.map((b) => {
    const isMine = b.userId === session.userId;
    const isSpaceOperator =
      session.role === "operator" &&
      spaceOwnerById.get(b.spaceId) === session.userId;
    if (isMine || isSpaceOperator) {
      return b;
    }
    return redactBooking(b);
  });

  return withSecurityHeaders(
    NextResponse.json({ bookings: scopedBookings }),
    origin
  );
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`bookings:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many booking requests. Please slow down." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const body = await req.json();
    const spaceId = sanitizeString(body?.spaceId, 80);
    const resourceId = sanitizeString(body?.resourceId, 80) || undefined;
    const visitDate = sanitizeString(body?.visitDate, 10);
    const startTime = sanitizeString(body?.startTime, 5);
    const endTime = sanitizeString(body?.endTime, 5);
    const rawCount = Number(body?.visitorCount ?? 1);
    const activity = sanitizeEnum(
      body?.activity,
      ACTIVITY_CATEGORIES,
      "Walking"
    );
    const visitorName =
      sanitizeString(
        body?.visitorDetails?.name ?? body?.visitorName,
        80
      ) || "";
    const contact =
      sanitizeString(body?.visitorDetails?.contact ?? body?.contact, 120) ||
      undefined;
    const passTypeRaw = sanitizeString(body?.passType, 20);

    if (
      !spaceId ||
      !isValidDateStr(visitDate) ||
      !isValidTimeStr(startTime) ||
      !isValidTimeStr(endTime)
    ) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Invalid booking date, time, or space." },
          { status: 400 }
        ),
        origin
      );
    }

    if (visitDate < getLocalTodayDateStr()) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Visit date cannot be in the past." },
          { status: 400 }
        ),
        origin
      );
    }

    if (endTime <= startTime) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "End time must be later than start time." },
          { status: 400 }
        ),
        origin
      );
    }

    if (!Number.isInteger(rawCount) || rawCount < 1) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Visitor count must be a positive whole number." },
          { status: 400 }
        ),
        origin
      );
    }

    const session = await getSessionUser();
    const resolvedVisitorName = visitorName || session?.name || "Guest Visitor";

    const booking = await mutateDb((db) => {
      const space = db.spaces.find((s) => s.id === spaceId);
      if (!space) {
        throw new RouteError(404, "Space not found.");
      }

      if (space.listingStatus === "paused") {
        throw new RouteError(409, "Space is currently paused by operator.");
      }

      if (space.accessType === "Request Based" && !contact) {
        throw new RouteError(
          400,
          "Contact details are required for request-based bookings."
        );
      }

      const resource = resourceId
        ? db.resources.find(
            (r) => r.id === resourceId && r.spaceId === space.id
          )
        : undefined;

      if (resourceId && !resource) {
        throw new RouteError(
          404,
          "Selected resource was not found for this space."
        );
      }
      if (resource && !resource.isActive) {
        throw new RouteError(409, "Selected resource is currently inactive.");
      }

      const maxCapacity = resource ? resource.capacity : space.capacity;
      if (rawCount > maxCapacity) {
        throw new RouteError(
          400,
          `Visitor count exceeds maximum capacity (${maxCapacity}).`
        );
      }

      if (resourceId) {
        const blockedSlot = db.slots.find(
          (sl) =>
            sl.resourceId === resourceId &&
            (sl.date === "daily" || sl.date === visitDate) &&
            sl.status !== "Available" &&
            !(endTime <= sl.startTime || startTime >= sl.endTime)
        );
        if (blockedSlot) {
          throw new RouteError(
            409,
            "This time slot is marked booked or unavailable."
          );
        }

        const conflict = db.bookings.some(
          (b) =>
            b.resourceId === resourceId &&
            b.visitDate === visitDate &&
            b.status !== "Cancelled" &&
            b.status !== "Rejected" &&
            !(endTime <= b.startTime || startTime >= b.endTime)
        );
        if (conflict) {
          throw new RouteError(
            409,
            "This time range overlaps with an existing reservation."
          );
        }
      }

      const passType: Booking["passType"] =
        passTypeRaw === "day_pass"
          ? "day_pass"
          : passTypeRaw === "open_visit"
          ? "open_visit"
          : space.accessType === "Open Access"
          ? "open_visit"
          : "slot";

      let status: Booking["status"] = "Confirmed";
      let paymentStatus: PaymentStatus = "free";
      const isFree =
        space.accessType === "Open Access" ||
        space.pricing.isFreeEntry ||
        (passType === "day_pass"
          ? space.pricing.dayPassPrice <= 0
          : space.pricing.baseSlotPrice <= 0);

      if (space.accessType === "Request Based") {
        status = "Pending";
        paymentStatus = "pending_approval";
      } else if (isFree) {
        status = "Confirmed";
        paymentStatus = "free";
      } else {
        status = "Confirmed";
        paymentStatus = "pending_payment";
      }

      const nowIso = new Date().toISOString();
      const created: Booking = {
        id: `bk-${crypto.randomUUID()}`,
        reference: `CG-${Math.random()
          .toString(36)
          .substring(2, 7)
          .toUpperCase()}`,
        spaceId: space.id,
        ...(resourceId ? { resourceId } : {}),
        visitDate,
        startTime,
        endTime,
        visitorCount: rawCount,
        activity,
        visitorDetails: {
          name: resolvedVisitorName,
          ...(contact ? { contact } : {}),
        },
        status,
        accessType: space.accessType,
        ...(session ? { userId: session.userId } : {}),
        passType,
        paymentStatus,
        amountPaid: 0,
        currency: space.pricing.currency,
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.bookings.unshift(created);
      return created;
    });

    liveBus.publish("booking:created", {
      id: booking.id,
      spaceId: booking.spaceId,
      resourceId: booking.resourceId,
      visitDate: booking.visitDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      visitorCount: booking.visitorCount,
      status: booking.status,
      accessType: booking.accessType,
      paymentStatus: booking.paymentStatus,
    });

    return withSecurityHeaders(
      NextResponse.json({ booking }, { status: 201 }),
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
