import { NextResponse } from "next/server";
import { isHttpsRequest, SESSION_COOKIE } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";

export async function POST(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 0,
  });
  return withSecurityHeaders(res, req.headers.get("origin"));
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
