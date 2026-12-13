import { NextResponse } from "next/server";
import { jsonError, withSecurityHeaders } from "@/lib/server/cors";
import { readDb, writeDb } from "@/lib/server/db";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import { sanitizeString } from "@/lib/server/sanitize";

export async function GET(req: Request) {
  const db = readDb();
  return withSecurityHeaders(
    NextResponse.json({ signals: db.signals }),
    req.headers.get("origin")
  );
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`signals:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many submissions. Please slow down.", 429);
  }

  try {
    const body = await req.json();
    const title = sanitizeString(body?.title, 120);
    const description = sanitizeString(body?.description, 1000);
    const category = sanitizeString(body?.category, 60) || "Other";
    const location = sanitizeString(body?.location, 120) || "Open Space";
    const spaceId = sanitizeString(body?.spaceId, 80) || undefined;
    const type = body?.type === "observation" ? "observation" : "civic_issue";

    if (!title || !description) {
      return jsonError("Title and description are required.", 400);
    }

    const db = readDb();
    const newSignal = {
      id: `sig-${Date.now()}`,
      spaceId,
      type: type as "observation" | "civic_issue",
      title,
      description,
      category,
      location,
      status: "submitted" as const,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    db.signals.unshift(newSignal);
    writeDb(db);

    return withSecurityHeaders(
      NextResponse.json({ signal: newSignal }, { status: 201 }),
      req.headers.get("origin")
    );
  } catch {
    return jsonError("Invalid request payload.", 400);
  }
}
