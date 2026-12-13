import { NextResponse } from "next/server";
import { getPlanById } from "@/lib/plansData";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`op-claim:${ip}`, 120, 60_000);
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

    const updated = await mutateDb((db) => {
      const idx = db.spaces.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Space not found.");
      }

      const current = db.spaces[idx];
      if (current.ownerUserId && current.ownerUserId !== session.userId) {
        throw new RouteError(
          409,
          "This space has already been claimed by another operator."
        );
      }
      if (current.ownerUserId === session.userId) {
        return current;
      }

      if (session.role !== "admin") {
        const opSub = db.subscriptions.find(
          (s) =>
            s.userId === session.userId &&
            s.audience === "operator" &&
            s.status === "active"
        );
        const opPlan = opSub ? getPlanById(opSub.planId) : undefined;
        const maxListings = opPlan ? opPlan.maxListings : 2;
        const ownedCount = db.spaces.filter(
          (s) => s.ownerUserId === session.userId
        ).length;
        if (ownedCount >= maxListings) {
          throw new RouteError(
            403,
            `Listing limit reached (${maxListings} spaces) for your current operator plan.`
          );
        }
      }

      const claimed = {
        ...current,
        ownerUserId: session.userId,
        verificationStatus: "Verified Operator" as const,
      };
      db.spaces[idx] = claimed;
      return claimed;
    });

    liveBus.publish("space:updated", {
      spaceId: updated.id,
      listingStatus: updated.listingStatus,
      capacity: updated.capacity,
      currentOccupancy: updated.currentOccupancy,
      verificationStatus: updated.verificationStatus,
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
      NextResponse.json({ error: "Invalid request." }, { status: 400 }),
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
