import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";

export async function POST(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return withSecurityHeaders(res, req.headers.get("origin"));
}
