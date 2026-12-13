import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  hashPassword,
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
import { isValidEmail, sanitizeString } from "@/lib/server/sanitize";
import { UserRole } from "@/lib/types";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const body = await req.json();
    const name = sanitizeString(body?.name, 80);
    const email = sanitizeString(body?.email, 160).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    const accountType =
      body?.accountType === "operator" ? "operator" : "user";
    const organizationName =
      sanitizeString(body?.organizationName, 120) || undefined;

    if (!name || !isValidEmail(email) || password.length < 8) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Valid name, email, and password (min 8 chars) are required." },
          { status: 400 }
        ),
        origin
      );
    }

    const role: UserRole = isAdminEmail(email)
      ? "admin"
      : accountType === "operator"
      ? "operator"
      : "user";

    const payload = await mutateDb((db) => {
      if (db.users.some((u) => u.email === email)) {
        throw new RouteError(409, "An account with this email already exists.");
      }

      const user = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        passwordHash: hashPassword(password),
        role,
        ...(organizationName ? { organizationName } : {}),
        createdAt: new Date().toISOString(),
      };

      db.users.push(user);

      const sessionPayload: SessionPayload = {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        ...(user.organizationName
          ? { organizationName: user.organizationName }
          : {}),
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      return sessionPayload;
    });

    const token = signSession(payload);
    const res = NextResponse.json(
      { user: toSessionUser(payload) },
      { status: 201 }
    );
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
