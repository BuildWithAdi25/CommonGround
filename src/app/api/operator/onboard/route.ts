import { NextResponse } from "next/server";
import {
  getSessionUser,
  isAdminEmail,
  isHttpsRequest,
  SESSION_COOKIE,
  SessionPayload,
  signSession,
  toSessionUser,
} from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";
import { UserRole } from "@/lib/types";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`op-onboard:${ip}`, 20, 60_000);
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
    const organizationName = sanitizeString(body?.organizationName, 120);
    if (!organizationName || organizationName.length < 2) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Valid organizationName (min 2 characters) is required." },
          { status: 400 }
        ),
        origin
      );
    }

    const payload = await mutateDb((db) => {
      const idx = db.users.findIndex((u) => u.id === session.userId);
      if (idx === -1) {
        throw new RouteError(404, "User account not found.");
      }

      const existing = db.users[idx];
      const nextRole: UserRole =
        session.role === "admin" ||
        existing.role === "admin" ||
        isAdminEmail(existing.email)
          ? "admin"
          : "operator";

      const updatedUser = {
        ...existing,
        role: nextRole,
        organizationName,
      };
      db.users[idx] = updatedUser;

      const nextPayload: SessionPayload = {
        userId: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        organizationName: updatedUser.organizationName,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      return nextPayload;
    });

    const token = signSession(payload);
    const res = NextResponse.json({ user: toSessionUser(payload) });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return withSecurityHeaders(res, origin);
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
