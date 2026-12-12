import { NextResponse } from "next/server";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb, writeDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  isValidDateStr,
  isValidTimeStr,
  sanitizeString,
} from "@/lib/server/sanitize";

export async function GET(req: Request) {
  const db = readDb();
  return withSecurityHeaders(
    NextResponse.json({ bookings: db.bookings }),
    req.headers.get("origin")
  );
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`bookings:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many booking requests. Please slow down.", 429);
  }

  try {
    const body = await req.json();
    const spaceId = sanitizeString(body?.spaceId, 80);
    const resourceId = sanitizeString(body?.resourceId, 80) || undefined;
    const visitDate = sanitizeString(body?.visitDate, 10);
    const startTime = sanitizeString(body?.startTime, 5);
    const endTime = sanitizeString(body?.endTime, 5);
    const visitorCount = Math.min(80, Math.max(1, Number(body?.visitorCount) || 1));
    const activity = sanitizeString(body?.activity, 50) || "Walking";
    const visitorName = sanitizeString(body?.visitorName, 80) || "Guest Visitor";

    if (
      !spaceId ||
      !isValidDateStr(visitDate) ||
      !isValidTimeStr(startTime) ||
      !isValidTimeStr(endTime)
    ) {
      return jsonError("Invalid booking date, time, or space.", 400);
    }

    if (endTime <= startTime) {
      return jsonError("End time must be later than start time.", 400);
    }

    const db = readDb();
    const space = db.spaces.find((s) => s.id === spaceId);
    if (!space) {
      return jsonError("Space not found.", 404);
    }

    if (resourceId) {
      const conflict = db.bookings.some(
        (b) =>
          b.resourceId === resourceId &&
          b.visitDate === visitDate &&
          b.status !== "Cancelled" &&
          b.status !== "Rejected" &&
          !(endTime <= b.startTime || startTime >= b.endTime)
      );
      if (conflict) {
        return jsonError(
          "This time range overlaps with an existing reservation.",
          409
        );
      }
    }

    const booking = {
      id: `bk-${Date.now()}`,
      reference: `CG-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      spaceId: space.id,
      resourceId,
      visitDate,
      startTime,
      endTime,
      visitorCount,
      activity: activity as never,
      visitorDetails: { name: visitorName },
      status:
        space.accessType === "Request Based"
          ? ("Pending" as const)
          : ("Confirmed" as const),
      accessType: space.accessType,
      isDemo: true,
      createdAt: new Date().toISOString(),
    };

    db.bookings.unshift(booking);
    writeDb(db);

    return withSecurityHeaders(
      NextResponse.json({ booking }, { status: 201 }),
      req.headers.get("origin")
    );
  } catch {
    return jsonError("Invalid request payload.", 400);
  }
}
