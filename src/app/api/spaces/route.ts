import { NextResponse } from "next/server";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city")?.toLowerCase();
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.toLowerCase();

  const db = readDb();
  const spaces = db.spaces.filter((s) => {
    if (city && s.city.toLowerCase() !== city) return false;
    if (category && s.category !== category) return false;
    if (q) {
      const hay = `${s.name} ${s.city} ${s.locality} ${s.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return withSecurityHeaders(
    NextResponse.json({ spaces }),
    req.headers.get("origin")
  );
}
