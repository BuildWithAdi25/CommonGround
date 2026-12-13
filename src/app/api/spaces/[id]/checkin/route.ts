import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";
import { CheckInEvent } from "@/lib/types";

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
  const rl = checkRateLimit(`checkin:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many check-in requests. Please wait a moment." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = sanitizeString(body?.action, 20);
    if (action !== "checkin" && action !== "checkout") {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Action must be 'checkin' or 'checkout'." },
          { status: 400 }
        ),
        origin
      );
    }

    let partySize = 1;
    if (body?.partySize !== undefined && body?.partySize !== null) {
      const parsed = Number(body.partySize);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "partySize must be a whole number between 1 and 20." },
            { status: 400 }
          ),
          origin
        );
      }
      partySize = parsed;
    }

    const session = await getSessionUser();
    const visitorName =
      sanitizeString(body?.visitorName, 60) || session?.name || "Visitor";

    const result = await mutateDb((db) => {
      const idx = db.spaces.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Space not found.");
      }

      const space = db.spaces[idx];
      if (space.listingStatus === "paused") {
        throw new RouteError(409, "Space is currently paused by operator.");
      }

      let nextOccupancy = space.currentOccupancy;
      if (action === "checkin") {
        if (space.currentOccupancy + partySize > space.capacity) {
          throw new RouteError(409, "Space is currently at full capacity.");
        }
        nextOccupancy = space.currentOccupancy + partySize;
      } else {
        nextOccupancy = Math.max(0, space.currentOccupancy - partySize);
      }

      const nowIso = new Date().toISOString();
      const updatedSpace = {
        ...space,
        currentOccupancy: nextOccupancy,
        occupancyUpdatedAt: nowIso,
      };
      db.spaces[idx] = updatedSpace;

      const checkin: CheckInEvent = {
        id: `chk-${crypto.randomUUID()}`,
        spaceId: space.id,
        ...(session ? { userId: session.userId } : {}),
        visitorName,
        action,
        partySize,
        occupancyAfter: nextOccupancy,
        createdAt: nowIso,
      };

      db.checkins.unshift(checkin);
      if (db.checkins.length > 200) {
        db.checkins = db.checkins.slice(0, 200);
      }

      return { space: updatedSpace, checkin };
    });

    liveBus.publish("space:occupancy", {
      spaceId: result.space.id,
      currentOccupancy: result.space.currentOccupancy,
      capacity: result.space.capacity,
      occupancyUpdatedAt: result.space.occupancyUpdatedAt,
      checkin: {
        id: result.checkin.id,
        spaceId: result.checkin.spaceId,
        action: result.checkin.action,
        partySize: result.checkin.partySize,
        occupancyAfter: result.checkin.occupancyAfter,
        createdAt: result.checkin.createdAt,
      },
    });

    const { userId: _uid, ...publicCheckin } = result.checkin;
    void _uid;

    return withSecurityHeaders(
      NextResponse.json({
        space: result.space,
        checkin: publicCheckin,
      }),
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
