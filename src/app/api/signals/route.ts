import crypto from "crypto";
import { NextResponse } from "next/server";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb, readDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  sanitizeEnum,
  sanitizeImageDataUrl,
  sanitizeString,
} from "@/lib/server/sanitize";
import {
  AvailabilityStatus,
  CommunitySignal,
  ObstructionLevel,
  ParkabilityAttributes,
  PathSurface,
  PathWidth,
  PriorityLevel,
  SeatingLevel,
  ShadeLevel,
  StepsOrCurb,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const PATH_SURFACES: readonly PathSurface[] = [
  "Smooth",
  "Uneven",
  "Gravel",
  "Unknown",
];
const STEPS_OR_CURBS: readonly StepsOrCurb[] = [
  "None",
  "Low",
  "Several",
  "Unknown",
];
const PATH_WIDTHS: readonly PathWidth[] = ["Roomy", "Narrow", "Unknown"];
const SEATING_LEVELS: readonly SeatingLevel[] = [
  "Available",
  "Limited",
  "None",
  "Unknown",
];
const SHADE_LEVELS: readonly ShadeLevel[] = ["High", "Some", "Low", "Unknown"];
const AVAILABILITY_STATUSES: readonly AvailabilityStatus[] = [
  "Available",
  "Unavailable",
  "Unknown",
];
const OBSTRUCTION_LEVELS: readonly ObstructionLevel[] = [
  "None",
  "Temporary",
  "Significant",
  "Unknown",
];
const PRIORITY_LEVELS: readonly PriorityLevel[] = ["low", "medium", "high"];

function sanitizeAttributes(raw: unknown): ParkabilityAttributes | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  return {
    path_surface: sanitizeEnum(obj.path_surface, PATH_SURFACES, "Unknown"),
    steps_or_curb: sanitizeEnum(obj.steps_or_curb, STEPS_OR_CURBS, "Unknown"),
    path_width: sanitizeEnum(obj.path_width, PATH_WIDTHS, "Unknown"),
    seating: sanitizeEnum(obj.seating, SEATING_LEVELS, "Unknown"),
    shade: sanitizeEnum(obj.shade, SHADE_LEVELS, "Unknown"),
    water: sanitizeEnum(obj.water, AVAILABILITY_STATUSES, "Unknown"),
    toilets: sanitizeEnum(obj.toilets, AVAILABILITY_STATUSES, "Unknown"),
    obstruction: sanitizeEnum(obj.obstruction, OBSTRUCTION_LEVELS, "Unknown"),
  };
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const { searchParams } = new URL(req.url);
  const spaceId = sanitizeString(searchParams.get("spaceId"), 80);
  const type = sanitizeString(searchParams.get("type"), 20);
  const status = sanitizeString(searchParams.get("status"), 20);

  const db = readDb();
  const signals = db.signals.filter((sig) => {
    if (spaceId && sig.spaceId !== spaceId) return false;
    if (type && sig.type !== type) return false;
    if (status && sig.status !== status) return false;
    return true;
  });

  return withSecurityHeaders(NextResponse.json({ signals }), origin);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`signals:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many submissions. Please slow down." },
        { status: 429 }
      ),
      origin
    );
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
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Title and description are required." },
          { status: 400 }
        ),
        origin
      );
    }

    let image: string | undefined;
    if (
      body?.image !== undefined &&
      body?.image !== null &&
      body?.image !== ""
    ) {
      image = sanitizeImageDataUrl(body.image, 500 * 1024);
      if (!image) {
        return withSecurityHeaders(
          NextResponse.json(
            {
              error:
                "Invalid image upload. Only JPEG, PNG, or WEBP data URLs up to 500KB are accepted.",
            },
            { status: 400 }
          ),
          origin
        );
      }
    }

    const priority =
      body?.priority !== undefined
        ? sanitizeEnum(body.priority, PRIORITY_LEVELS, "medium")
        : undefined;
    const attributes = sanitizeAttributes(body?.attributes);
    const suggestedAction =
      sanitizeString(body?.suggestedAction, 500) || undefined;
    const shareTextEn = sanitizeString(body?.shareTextEn, 1500) || undefined;
    const shareTextMr = sanitizeString(body?.shareTextMr, 1500) || undefined;

    const newSignal: CommunitySignal = {
      id: `sig-${crypto.randomUUID()}`,
      ...(spaceId ? { spaceId } : {}),
      type,
      title,
      description,
      category,
      location,
      ...(image ? { image } : {}),
      ...(priority ? { priority } : {}),
      ...(attributes ? { attributes } : {}),
      ...(suggestedAction ? { suggestedAction } : {}),
      ...(shareTextEn ? { shareTextEn } : {}),
      ...(shareTextMr ? { shareTextMr } : {}),
      status: "submitted",
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((db) => {
      db.signals.unshift(newSignal);
    });

    liveBus.publish("signal:created", {
      id: newSignal.id,
      spaceId: newSignal.spaceId,
      type: newSignal.type,
      title: newSignal.title,
      category: newSignal.category,
      location: newSignal.location,
      status: newSignal.status,
      priority: newSignal.priority,
      createdAt: newSignal.createdAt,
    });

    return withSecurityHeaders(
      NextResponse.json({ signal: newSignal }, { status: 201 }),
      origin
    );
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
