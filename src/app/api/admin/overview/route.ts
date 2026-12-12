import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return jsonError("Authentication required.", 401);
  }
  if (user.role !== "admin") {
    return jsonError("Forbidden: Admin access required.", 403);
  }

  const db = readDb();
  return withSecurityHeaders(
    NextResponse.json({
      stats: {
        spaces: db.spaces.length,
        bookings: db.bookings.length,
        signals: db.signals.length,
        users: db.users.length,
      },
      pendingBookings: db.bookings.filter((b) => b.status === "Pending"),
    }),
    req.headers.get("origin")
  );
}
