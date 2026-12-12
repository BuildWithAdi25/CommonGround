import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";

export async function GET(req: Request) {
  const user = await getSessionUser();
  return withSecurityHeaders(
    NextResponse.json({ user: user ?? null }),
    req.headers.get("origin")
  );
}
