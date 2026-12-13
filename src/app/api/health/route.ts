import { NextResponse } from "next/server";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = readDb();
  return withSecurityHeaders(
    NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      spacesCount: db.spaces.length,
      dbReady: true,
    }),
    req.headers.get("origin")
  );
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
