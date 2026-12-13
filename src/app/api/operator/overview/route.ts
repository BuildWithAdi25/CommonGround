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

  const db = readDb();

  const ownedSpaces =
    session.role === "admin"
      ? db.spaces.filter((s) => Boolean(s.ownerUserId))
      : db.spaces.filter((s) => s.ownerUserId === session.userId);

  const claimableSpaces = db.spaces.filter((s) => !s.ownerUserId);

  const ownedSpaceIds = new Set(ownedSpaces.map((s) => s.id));

  const bookings =
    session.role === "admin"
      ? db.bookings
      : db.bookings.filter((b) => ownedSpaceIds.has(b.spaceId));

  const transactions =
    session.role === "admin"
      ? db.transactions.filter((t) => t.kind === "booking")
      : db.transactions.filter(
          (t) =>
            t.kind === "booking" &&
            (t.ownerUserId === session.userId ||
              (t.spaceId ? ownedSpaceIds.has(t.spaceId) : false))
        );

  const activeTransactions = transactions.filter(
    (t) => t.status !== "refunded"
  );

  let grossRevenueUsd = 0;
  let platformFeesUsd = 0;
  let netRevenueUsd = 0;
  const revenueByCurrency: Record<
    string,
    { gross: number; fees: number; net: number; grossUsd: number }
  > = {};

  for (const tx of activeTransactions) {
    const currency = (tx.currency || "USD").toUpperCase();
    const txGrossUsd = tx.amountUsd ?? toUsd(tx.amount, currency);
    const txFeeUsd = tx.platformFeeUsd ?? toUsd(tx.platformFee, currency);
    const txNetUsd =
      tx.netOperatorAmountUsd ?? toUsd(tx.netOperatorAmount, currency);

    grossRevenueUsd += txGrossUsd;
    platformFeesUsd += txFeeUsd;
    netRevenueUsd += txNetUsd;

    if (!revenueByCurrency[currency]) {
      revenueByCurrency[currency] = {
        gross: 0,
        fees: 0,
        net: 0,
        grossUsd: 0,
      };
    }
    revenueByCurrency[currency].gross = round2(
      revenueByCurrency[currency].gross + tx.amount
    );
    revenueByCurrency[currency].fees = round2(
      revenueByCurrency[currency].fees + tx.platformFee
    );
    revenueByCurrency[currency].net = round2(
      revenueByCurrency[currency].net + tx.netOperatorAmount
    );
    revenueByCurrency[currency].grossUsd = round2(
      revenueByCurrency[currency].grossUsd + txGrossUsd
    );
  }

  const analytics = {
    grossRevenueUsd: round2(grossRevenueUsd),
    platformFeesUsd: round2(platformFeesUsd),
    netRevenueUsd: round2(netRevenueUsd),
    revenueByCurrency,
    totalBookings: bookings.length,
    pendingCount: bookings.filter((b) => b.status === "Pending").length,
    confirmedCount: bookings.filter((b) => b.status === "Confirmed").length,
    liveOccupancyTotal: ownedSpaces.reduce(
      (sum, s) => sum + s.currentOccupancy,
      0
    ),
    totalCapacity: ownedSpaces.reduce((sum, s) => sum + s.capacity, 0),
  };

  return withSecurityHeaders(
    NextResponse.json({
      ownedSpaces,
      claimableSpaces,
      bookings,
      transactions,
      analytics,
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
