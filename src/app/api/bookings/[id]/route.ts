import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  getLocalTodayDateStr,
  isValidDateStr,
  isValidTimeStr,
  sanitizeString,
} from "@/lib/server/sanitize";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`bookings-patch:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = sanitizeString(body?.action, 20);
    const session = await getSessionUser();

    const updated = await mutateDb((db) => {
      const idx = db.bookings.findIndex((b) => b.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Booking not found.");
      }

      const current = db.bookings[idx];
      const space = db.spaces.find((s) => s.id === current.spaceId);

      if (current.userId) {
        if (!session) {
          throw new RouteError(
            401,
            "Authentication required to modify this booking."
          );
        }
        const isOwner = current.userId === session.userId;
        const isSpaceOperator =
          session.role === "operator" &&
          space?.ownerUserId === session.userId;
        const isAdmin = session.role === "admin";
        if (!isOwner && !isSpaceOperator && !isAdmin) {
          throw new RouteError(
            403,
            "Forbidden: you do not have permission to modify this booking."
          );
        }
      }

      const nowIso = new Date().toISOString();

      if (action === "cancel") {
        if (current.status === "Rejected" || current.status === "Completed") {
          throw new RouteError(
            409,
            "Cannot cancel a booking that is already rejected or completed."
          );
        }

        const wasPaid = current.paymentStatus === "paid";
        if (wasPaid) {
          for (let i = 0; i < db.transactions.length; i++) {
            const tx = db.transactions[i];
            if (
              tx.status === "succeeded" &&
              (tx.id === current.transactionId || tx.bookingId === current.id)
            ) {
              db.transactions[i] = { ...tx, status: "refunded" };
            }
          }
        }

        const nextBooking = {
          ...current,
          status: "Cancelled" as const,
          paymentStatus: wasPaid
            ? ("refunded" as const)
            : current.paymentStatus,
          updatedAt: nowIso,
        };
        db.bookings[idx] = nextBooking;
        return nextBooking;
      }

      if (action === "reschedule") {
        if (
          current.status === "Cancelled" ||
          current.status === "Rejected" ||
          current.status === "Completed"
        ) {
          throw new RouteError(
            409,
            "Cannot reschedule a cancelled, rejected, or completed booking."
          );
        }

        const visitDate = sanitizeString(body?.visitDate, 10);
        const startTime = sanitizeString(body?.startTime, 5);
        const endTime = sanitizeString(body?.endTime, 5);

        if (
          !isValidDateStr(visitDate) ||
          !isValidTimeStr(startTime) ||
          !isValidTimeStr(endTime) ||
          endTime <= startTime
        ) {
          throw new RouteError(400, "Invalid reschedule date or time.");
        }

        if (visitDate < getLocalTodayDateStr()) {
          throw new RouteError(400, "Reschedule date cannot be in the past.");
        }

        if (current.resourceId) {
          const blockedSlot = db.slots.find(
            (sl) =>
              sl.resourceId === current.resourceId &&
              (sl.date === "daily" || sl.date === visitDate) &&
              sl.status !== "Available" &&
              !(endTime <= sl.startTime || startTime >= sl.endTime)
          );
          if (blockedSlot) {
            throw new RouteError(
              409,
              "Target time slot is marked booked or unavailable."
            );
          }

          const conflict = db.bookings.some(
            (b) =>
              b.id !== id &&
              b.resourceId === current.resourceId &&
              b.visitDate === visitDate &&
              b.status !== "Cancelled" &&
              b.status !== "Rejected" &&
              !(endTime <= b.startTime || startTime >= b.endTime)
          );
          if (conflict) {
            throw new RouteError(
              409,
              "Target time range overlaps with an existing reservation."
            );
          }
        }

        const nextBooking = {
          ...current,
          visitDate,
          startTime,
          endTime,
          status:
            current.accessType === "Request Based"
              ? ("Pending" as const)
              : current.status,
          updatedAt: nowIso,
        };
        db.bookings[idx] = nextBooking;
        return nextBooking;
      }

      throw new RouteError(400, "Unsupported action.");
    });

    liveBus.publish("booking:updated", {
      id: updated.id,
      spaceId: updated.spaceId,
      resourceId: updated.resourceId,
      visitDate: updated.visitDate,
      startTime: updated.startTime,
      endTime: updated.endTime,
      visitorCount: updated.visitorCount,
      status: updated.status,
      accessType: updated.accessType,
      paymentStatus: updated.paymentStatus,
    });

    return withSecurityHeaders(NextResponse.json({ booking: updated }), origin);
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
