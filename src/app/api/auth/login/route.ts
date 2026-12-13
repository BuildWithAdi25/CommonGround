import { NextResponse } from "next/server";
import {
  isAdminEmail,
  isHttpsRequest,
  SESSION_COOKIE,
  SessionPayload,
  signSession,
  toSessionUser,
  verifyPassword,
} from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { isValidEmail, sanitizeString } from "@/lib/server/sanitize";

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const body = await req.json();
    const email = sanitizeString(body?.email, 160).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Invalid email or password." },
          { status: 400 }
        ),
        origin
      );
    }

    const db = readDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        ),
        origin
      );
    }

    const effectiveRole = isAdminEmail(user.email) ? "admin" : user.role;

    const payload: SessionPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: effectiveRole,
      ...(user.organizationName
        ? { organizationName: user.organizationName }
        : {}),
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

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
  } catch {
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
