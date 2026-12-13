import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";
import {
  getLocalTodayDateStr,
  isValidDateStr,
  sanitizeString,
} from "@/lib/server/sanitize";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const { searchParams } = new URL(req.url);

  const city = sanitizeString(searchParams.get("city"), 80).toLowerCase();
  const category = sanitizeString(searchParams.get("category"), 80);
  const activity = sanitizeString(searchParams.get("activity"), 80);
  const accessType = sanitizeString(searchParams.get("accessType"), 40);
  const facility = sanitizeString(searchParams.get("facility"), 80);
  const q = sanitizeString(searchParams.get("q"), 120).toLowerCase();
  const dateParam = sanitizeString(searchParams.get("date"), 10);
  const includePausedParam = searchParams.get("includePaused");
  const wantPaused =
    includePausedParam === "1" || includePausedParam === "true";

  const hasExplicitDate = isValidDateStr(dateParam);
  const targetDate = hasExplicitDate
    ? dateParam
    : getLocalTodayDateStr();

  const session = wantPaused ? await getSessionUser() : null;
  const db = readDb();

  const spaces = db.spaces.filter((s) => {
    const isPaused = s.listingStatus === "paused";
    if (isPaused) {
      if (!wantPaused || !session) return false;
      const canSeePaused =
        session.role === "admin" ||
        (session.role === "operator" && s.ownerUserId === session.userId);
      if (!canSeePaused) return false;
    }

    if (city && s.city.toLowerCase() !== city) return false;
    if (category && s.category !== category) return false;
    if (accessType && s.accessType !== accessType) return false;
    if (
      activity &&
      !s.activities.some((a) => a.toLowerCase() === activity.toLowerCase())
    ) {
      return false;
    }
    if (
      facility &&
      !s.amenities.some((am) => am.toLowerCase() === facility.toLowerCase())
    ) {
      return false;
    }
    if (q) {
      const hay = `${s.name} ${s.city} ${s.country ?? ""} ${s.locality} ${
        s.address
      } ${s.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const spaceIds = new Set(spaces.map((s) => s.id));
  const resources = db.resources.filter(
    (r) => spaceIds.has(r.spaceId) && r.isActive
  );
  const resourceIds = new Set(resources.map((r) => r.id));

  const activeBookingsOnDate = db.bookings.filter(
    (b) =>
      b.visitDate === targetDate &&
      b.status !== "Cancelled" &&
      b.status !== "Rejected" &&
      b.resourceId &&
      resourceIds.has(b.resourceId)
  );

  const slots = db.slots
    .filter(
      (sl) =>
        resourceIds.has(sl.resourceId) &&
        (!hasExplicitDate || sl.date === "daily" || sl.date === targetDate)
    )
    .map((sl) => {
      if (sl.status !== "Available") {
        return {
          ...sl,
          ...(hasExplicitDate ? { date: targetDate } : {}),
          remainingCapacity: 0,
        };
      }
      const hasOverlap = activeBookingsOnDate.some(
        (b) =>
          b.resourceId === sl.resourceId &&
          !(sl.endTime <= b.startTime || sl.startTime >= b.endTime)
      );

      const remainingCapacity = hasOverlap ? 0 : sl.capacity;
      if (!hasExplicitDate) {
        return {
          ...sl,
          remainingCapacity,
        };
      }
      return {
        ...sl,
        date: targetDate,
        remainingCapacity,
        status: hasOverlap ? ("Booked" as const) : ("Available" as const),
      };
    });

  const recentCheckins = db.checkins
    .filter((c) => spaceIds.has(c.spaceId))
    .slice(0, 20)
    .map((c) => ({
      id: c.id,
      spaceId: c.spaceId,
      visitorName: c.visitorName,
      action: c.action,
      partySize: c.partySize,
      occupancyAfter: c.occupancyAfter,
      createdAt: c.createdAt,
    }));

  return withSecurityHeaders(
    NextResponse.json({
      spaces,
      resources,
      slots,
      recentCheckins,
      date: targetDate,
    }),
    origin
  );
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
