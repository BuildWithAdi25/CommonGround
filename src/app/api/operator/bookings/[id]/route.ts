import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";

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
  const rl = checkRateLimit(`op-bookings:${ip}`, 120, 60_000);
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
    const body = await req.json();
    const action = sanitizeString(body?.action, 20);
    const operatorNote = sanitizeString(body?.operatorNote, 300) || undefined;

    if (
      action !== "approve" &&
      action !== "reject" &&
      action !== "complete"
    ) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Action must be 'approve', 'reject', or 'complete'." },
          { status: 400 }
        ),
        origin
      );
    }

    const updated = await mutateDb((db) => {
      const idx = db.bookings.findIndex((b) => b.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Booking not found.");
      }

      const current = db.bookings[idx];
      const space = db.spaces.find((s) => s.id === current.spaceId);
      if (!space) {
        throw new RouteError(404, "Associated space not found.");
      }

      if (
        session.role !== "admin" &&
        space.ownerUserId !== session.userId
      ) {
        throw new RouteError(
          403,
          "Forbidden: you do not own the space for this booking."
        );
      }

      const nowIso = new Date().toISOString();

      if (action === "approve") {
        if (current.status !== "Pending") {
          throw new RouteError(
            409,
            "Only pending bookings can be approved."
          );
        }
        const next = {
          ...current,
          status: "Confirmed" as const,
          ...(operatorNote ? { operatorNote } : {}),
          updatedAt: nowIso,
        };
        db.bookings[idx] = next;
        return next;
      }

      if (action === "reject") {
        if (current.status !== "Pending") {
          throw new RouteError(
            409,
            "Only pending bookings can be rejected."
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
        const next = {
          ...current,
          status: "Rejected" as const,
          paymentStatus: wasPaid
            ? ("refunded" as const)
            : current.paymentStatus,
          ...(operatorNote ? { operatorNote } : {}),
          updatedAt: nowIso,
        };
        db.bookings[idx] = next;
        return next;
      }

      // action === "complete"
      if (current.status !== "Confirmed") {
        throw new RouteError(
          409,
          "Only confirmed bookings can be marked completed."
        );
      }
      const next = {
        ...current,
        status: "Completed" as const,
        ...(operatorNote ? { operatorNote } : {}),
        updatedAt: nowIso,
      };
      db.bookings[idx] = next;
      return next;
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
