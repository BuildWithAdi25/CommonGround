import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb, readDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";

export const dynamic = "force-dynamic";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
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

  const db = readDb();
  const subscriptions = db.subscriptions.filter(
    (s) => s.userId === session.userId
  );

  return withSecurityHeaders(NextResponse.json({ subscriptions }), origin);
}

export async function PATCH(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`saas-subs:${ip}`, 120, 60_000);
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

  try {
    const body = await req.json();
    const action = sanitizeString(body?.action, 20);
    const subId = sanitizeString(body?.subscriptionId ?? body?.id, 80);

    if (action !== "cancel" || !subId) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "subscriptionId and action='cancel' are required." },
          { status: 400 }
        ),
        origin
      );
    }

    const updated = await mutateDb((db) => {
      const idx = db.subscriptions.findIndex((s) => s.id === subId);
      if (idx === -1) {
        throw new RouteError(404, "Subscription not found.");
      }

      const current = db.subscriptions[idx];
      if (current.userId !== session.userId && session.role !== "admin") {
        throw new RouteError(
          403,
          "Forbidden: you do not own this subscription."
        );
      }

      if (current.status === "cancelled") {
        return current;
      }

      const next = {
        ...current,
        status: "cancelled" as const,
        cancelledAt: new Date().toISOString(),
      };
      db.subscriptions[idx] = next;
      return next;
    });

    return withSecurityHeaders(
      NextResponse.json({ subscription: updated }),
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
