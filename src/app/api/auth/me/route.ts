import { NextResponse } from "next/server";
import { getSessionUser, isAdminEmail, toSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { readDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const session = await getSessionUser();
  if (!session) {
    return withSecurityHeaders(
      NextResponse.json({ user: null, subscriptions: [] }),
      origin
    );
  }

  const db = readDb();
  const storedUser = db.users.find((u) => u.id === session.userId);
  const user = storedUser
    ? {
        id: storedUser.id,
        name: storedUser.name,
        email: storedUser.email,
        role: isAdminEmail(storedUser.email)
          ? ("admin" as const)
          : storedUser.role,
        ...(storedUser.organizationName
          ? { organizationName: storedUser.organizationName }
          : {}),
      }
    : toSessionUser(session);

  const subscriptions = db.subscriptions.filter(
    (sub) => sub.userId === session.userId && sub.status === "active"
  );

  return withSecurityHeaders(
    NextResponse.json({ user, subscriptions }),
    origin
  );
}

export async function OPTIONS(req: Request) {
  return withSecurityHeaders(
    new NextResponse(null, { status: 204 }),
    req.headers.get("origin")
  );
}
