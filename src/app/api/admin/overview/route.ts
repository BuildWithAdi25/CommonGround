import { NextResponse } from "next/server";
import { toUsd } from "@/lib/plansData";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const user = await getSessionUser();
  if (!user) {
    return withSecurityHeaders(
      NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      origin
    );
  }
  if (user.role !== "admin") {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Forbidden: Admin access required." },
        { status: 403 }
      ),
      origin
    );
  }

  const db = readDb();

  const grossVolumeUsd = round2(
    db.transactions
      .filter((t) => t.status !== "refunded")
      .reduce(
        (sum, t) => sum + (t.amountUsd ?? toUsd(t.amount, t.currency)),
        0
      )
  );

  return withSecurityHeaders(
    NextResponse.json({
      stats: {
        spaces: db.spaces.length,
        bookings: db.bookings.length,
        signals: db.signals.length,
        users: db.users.length,
        operators: db.users.filter((u) => u.role === "operator").length,
        activeSubscriptions: db.subscriptions.filter(
          (s) => s.status === "active"
        ).length,
        grossVolumeUsd,
      },
      pendingBookings: db.bookings.filter((b) => b.status === "Pending"),
      recentTransactions: db.transactions.slice(0, 25),
      recentSignals: db.signals.slice(0, 25),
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
