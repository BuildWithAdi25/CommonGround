import { NextResponse } from "next/server";
import {
  hashPassword,
  SESSION_COOKIE,
  signSession,
} from "@/lib/server/auth";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb, writeDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { isValidEmail, sanitizeString } from "@/lib/server/sanitize";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many requests. Please try again later.", 429);
  }

  try {
    const body = await req.json();
    const name = sanitizeString(body?.name, 80);
    const email = sanitizeString(body?.email, 160).toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";

    if (!name || !isValidEmail(email) || password.length < 8) {
      return jsonError(
        "Valid name, email, and password (min 8 chars) are required.",
        400
      );
    }

    const db = readDb();
    if (db.users.some((u) => u.email === email)) {
      return jsonError("An account with this email already exists.", 409);
    }

    const adminEmails = (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const role = adminEmails.includes(email) ? "admin" : "user";

    const user = {
      id: `usr-${Date.now()}`,
      name,
      email,
      passwordHash: hashPassword(password),
      role: role as "user" | "admin",
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    writeDb(db);

    const token = signSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const res = NextResponse.json(
      { user: { id: user.id, name: user.name, email: user.email, role: user.role } },
      { status: 201 }
    );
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
