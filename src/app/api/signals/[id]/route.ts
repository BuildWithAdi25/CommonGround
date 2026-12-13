import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";
import { SignalStatus } from "@/lib/types";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const VALID_STATUSES: readonly SignalStatus[] = [
  "submitted",
  "needs_review",
  "resolved",
];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`signals-patch:${ip}`, 120, 60_000);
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
    const statusRaw = sanitizeString(body?.status, 30);

    if (!(VALID_STATUSES as readonly string[]).includes(statusRaw)) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Status must be 'submitted', 'needs_review', or 'resolved'." },
          { status: 400 }
        ),
        origin
      );
    }

    const nextStatus = statusRaw as SignalStatus;

    const updated = await mutateDb((db) => {
      const idx = db.signals.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new RouteError(404, "Signal not found.");
      }
      const next = { ...db.signals[idx], status: nextStatus };
      db.signals[idx] = next;
      return next;
    });

    liveBus.publish("signal:updated", {
      id: updated.id,
      spaceId: updated.spaceId,
      type: updated.type,
      title: updated.title,
      category: updated.category,
      location: updated.location,
      status: updated.status,
      priority: updated.priority,
      createdAt: updated.createdAt,
    });

    return withSecurityHeaders(NextResponse.json({ signal: updated }), origin);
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
