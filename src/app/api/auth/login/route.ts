import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  signSession,
  verifyPassword,
} from "@/lib/server/auth";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { isValidEmail, sanitizeString } from "@/lib/server/sanitize";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many login attempts. Please try again later.", 429);
  }

  try {
    const body = await req.json();
    const email = sanitizeString(body?.email, 160).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return jsonError("Invalid email or password.", 400);
    }

    const db = readDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return jsonError("Invalid email or password.", 401);
    }

    const token = signSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const res = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return withSecurityHeaders(res, req.headers.get("origin"));
  } catch {
    return jsonError("Invalid request payload.", 400);
  }
}
