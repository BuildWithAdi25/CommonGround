import { NextResponse } from "next/server";
import { SAAS_PLANS } from "@/lib/plansData";
import { withSecurityHeaders } from "@/lib/server/cors";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withSecurityHeaders(
    NextResponse.json({ plans: SAAS_PLANS }),
    req.headers.get("origin")
  );
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
