import { NextResponse } from "next/server";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb, writeDb } from "@/lib/server/db";
import {
  isValidDateStr,
  isValidTimeStr,
  sanitizeString,
} from "@/lib/server/sanitize";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = sanitizeString(body?.action, 20);

    const db = readDb();
    const idx = db.bookings.findIndex((b) => b.id === id);
    if (idx === -1) {
      return jsonError("Booking not found.", 404);
    }

    if (action === "cancel") {
      db.bookings[idx] = { ...db.bookings[idx], status: "Cancelled" };
      writeDb(db);
      return withSecurityHeaders(
        NextResponse.json({ booking: db.bookings[idx] }),
        req.headers.get("origin")
      );
    }

    if (action === "reschedule") {
      const visitDate = sanitizeString(body?.visitDate, 10);
      const startTime = sanitizeString(body?.startTime, 5);
      const endTime = sanitizeString(body?.endTime, 5);
      if (
        !isValidDateStr(visitDate) ||
        !isValidTimeStr(startTime) ||
        !isValidTimeStr(endTime) ||
        endTime <= startTime
      ) {
        return jsonError("Invalid reschedule date or time.", 400);
      }

      const current = db.bookings[idx];
      db.bookings[idx] = {
        ...current,
        visitDate,
        startTime,
        endTime,
        status: current.accessType === "Request Based" ? "Pending" : current.status,
      };
      writeDb(db);
      return withSecurityHeaders(
        NextResponse.json({ booking: db.bookings[idx] }),
        req.headers.get("origin")
      );
    }

    return jsonError("Unsupported action.", 400);
  } catch {
    return jsonError("Invalid request payload.", 400);
  }
}
