import { NextResponse } from "next/server";
import { withSecurityHeaders } from "@/lib/server/cors";

export async function GET(req: Request) {
  return withSecurityHeaders(
    NextResponse.json({ status: "ok", timestamp: new Date().toISOString() }),
    req.headers.get("origin")
  );
}
