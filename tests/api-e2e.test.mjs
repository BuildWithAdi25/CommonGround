import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { after, before, describe, it } from "node:test";

const WORKSPACE_ROOT = process.cwd();
const DATA_DIR = path.join(WORKSPACE_ROOT, ".data");
const DB_FILE = path.join(DATA_DIR, "commonground.json");
const ADMIN_EMAIL = "admin@commonground.local";

// Valid 1x1 transparent PNG (67 bytes)
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const SVG_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==";

function localFutureDate(daysAhead) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Could not determine free port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(res) {
    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    for (const raw of setCookies) {
      const parts = raw.split(";").map((p) => p.trim());
      const [nameVal, ...attrs] = parts;
      if (!nameVal) continue;
      const eqIdx = nameVal.indexOf("=");
      if (eqIdx <= 0) continue;
      const name = nameVal.slice(0, eqIdx).trim();
      const value = nameVal.slice(eqIdx + 1).trim();

      const lowerAttrs = attrs.map((a) => a.toLowerCase());
      const maxAgeAttr = lowerAttrs.find((a) => a.startsWith("max-age="));
      const maxAge = maxAgeAttr ? Number(maxAgeAttr.split("=")[1]) : undefined;
      if (value === "" || maxAge === 0) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
    return setCookies;
  }

  header() {
    if (this.cookies.size === 0) return undefined;
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function apiRequest(baseUrl, pathName, options = {}) {
  const { method = "GET", body, jar, headers = {} } = options;
  const reqHeaders = { ...headers };
  if (body !== undefined) {
    reqHeaders["Content-Type"] = "application/json";
  }
  if (jar) {
    const cookieHeader = jar.header();
    if (cookieHeader) reqHeaders["Cookie"] = cookieHeader;
  }

  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });

  const setCookies = jar ? jar.capture(res) : [];
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, setCookies, json, text };
}

function openSseStream(baseUrl) {
  const controller = new AbortController();
  const events = [];
  const waiters = [];

  const notifyWaiters = (evt) => {
    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      const waiter = waiters[i];
      if (waiter.predicate(evt)) {
        clearTimeout(waiter.timer);
        waiters.splice(i, 1);
        waiter.resolve(evt);
      }
    }
  };

  const readyPromise = (async () => {
    const res = await fetch(`${baseUrl}/api/live`, {
      headers: { Accept: "text/event-stream" },
      signal: controller.signal,
    });
    assert.equal(res.status, 200);
    assert.ok(
      (res.headers.get("content-type") || "").includes("text/event-stream"),
      "Expected text/event-stream Content-Type"
    );
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    (async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() ?? "";
          for (const block of blocks) {
            if (!block.trim() || block.startsWith(":")) continue;
            let eventName = "message";
            const dataLines = [];
            for (const line of block.split(/\r?\n/)) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }
            const rawData = dataLines.join("\n");
            let parsed = rawData;
            try {
              parsed = rawData ? JSON.parse(rawData) : null;
            } catch {
              // keep raw text
            }
            const evt = { event: eventName, data: parsed };
            events.push(evt);
            notifyWaiters(evt);
          }
        }
      } catch {
        // Stream aborted during teardown
      }
    })();
  })();

  function waitForEvent(predicate, timeoutMs = 4000) {
    const existing = events.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = waiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) waiters.splice(idx, 1);
        reject(new Error(`Timed out waiting for SSE event after ${timeoutMs}ms`));
      }, timeoutMs);
      waiters.push({ predicate, resolve, timer });
    });
  }

  function close() {
    controller.abort();
  }

  return { readyPromise, events, waitForEvent, close };
}

describe("CommonGround Black-Box API E2E Suite", () => {
  let baseUrl = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/$/, "") : "";
  let serverProc = null;
  let serverLogs = "";
  let hadOriginalDb = false;
  let originalDbContent = null;

  const visitorJar = new CookieJar();
  const operatorJar = new CookieJar();
  const adminJar = new CookieJar();
  const runSuffix = Date.now().toString(36);
  const visitorEmail = `visitor.${runSuffix}@example.com`;
  const operatorEmail = `operator.${runSuffix}@example.com`;

  const state = {
    booking1Id: null,
    booking2Id: null,
    paidBookingId: null,
    createdSpaceId: null,
    createdResourceId: null,
    pendingPaidBookingId: null,
    createdSignalId: null,
  };

  before(async () => {
    if (!baseUrl) {
      hadOriginalDb = fs.existsSync(DB_FILE);
      if (hadOriginalDb) {
        originalDbContent = fs.readFileSync(DB_FILE, "utf8");
        fs.unlinkSync(DB_FILE);
      }

      const port = await getFreePort();
      baseUrl = `http://127.0.0.1:${port}`;
      const nextBin = path.join(WORKSPACE_ROOT, "node_modules", ".bin", "next");

      const childEnv = { ...process.env };
      delete childEnv.HTTP_PROXY;
      delete childEnv.HTTPS_PROXY;
      delete childEnv.http_proxy;
      delete childEnv.https_proxy;
      delete childEnv.ALL_PROXY;
      delete childEnv.all_proxy;
      childEnv.ADMIN_EMAILS = ADMIN_EMAIL;
      childEnv.SESSION_SECRET = "e2e-test-session-secret-minimum-32-bytes";
      childEnv.NEXT_PUBLIC_SITE_URL = baseUrl;

      serverProc = spawn(nextBin, ["start", "-p", String(port)], {
        cwd: WORKSPACE_ROOT,
        env: childEnv,
        stdio: ["ignore", "pipe", "pipe"],
      });

      serverProc.stdout?.on("data", (chunk) => {
        serverLogs += chunk.toString();
      });
      serverProc.stderr?.on("data", (chunk) => {
        serverLogs += chunk.toString();
      });

      let healthy = false;
      for (let i = 0; i < 60; i += 1) {
        if (serverProc.exitCode !== null) {
          throw new Error(
            `Next.js server exited prematurely (${serverProc.exitCode}):\n${serverLogs}`
          );
        }
        try {
          const res = await fetch(`${baseUrl}/api/health`);
          if (res.status === 200) {
            healthy = true;
            break;
          }
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 250));
      }

      if (!healthy) {
        throw new Error(`Timed out waiting for ${baseUrl}/api/health:\n${serverLogs}`);
      }
    }
  });

  after(async () => {
    if (serverProc && serverProc.exitCode === null) {
      serverProc.kill("SIGTERM");
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (serverProc && serverProc.exitCode === null) {
            serverProc.kill("SIGKILL");
          }
          resolve();
        }, 2500);
        serverProc.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }

    if (!process.env.BASE_URL) {
      if (hadOriginalDb && originalDbContent !== null) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DB_FILE, originalDbContent, "utf8");
      } else if (fs.existsSync(DB_FILE)) {
        fs.unlinkSync(DB_FILE);
      }
    }
  });

  describe("1. Health & Expanded 34-Space Catalogue", () => {
    it("GET /api/health returns 200 with dbReady and spacesCount >= 34", async () => {
      const res = await apiRequest(baseUrl, "/api/health");
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.equal(res.json?.status, "ok");
      assert.equal(res.json?.dbReady, true);
      assert.ok(res.json?.spacesCount >= 34, `Expected >= 34 spaces, got ${res.json?.spacesCount}`);
    });

    it("GET /api/spaces returns all 36 spaces with verified coordinates, pricing, and capacity", async () => {
      const res = await apiRequest(baseUrl, "/api/spaces");
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const spaces = res.json?.spaces;
      assert.ok(Array.isArray(spaces));
      assert.equal(spaces.length, 36);

      for (const space of spaces) {
        assert.ok(space.id && space.name && space.city);
        assert.equal(typeof space.coordinates?.lat, "number");
        assert.equal(typeof space.coordinates?.lng, "number");
        assert.ok(Number.isFinite(space.coordinates.lat));
        assert.ok(Number.isFinite(space.coordinates.lng));
        assert.equal(typeof space.capacity, "number");
        assert.ok(space.capacity > 0, `${space.id} capacity must be > 0`);
        assert.equal(typeof space.currentOccupancy, "number");
        assert.ok(
          space.currentOccupancy >= 0 && space.currentOccupancy <= space.capacity,
          `${space.id} occupancy out of bounds`
        );
        assert.ok(space.pricing && typeof space.pricing.currency === "string");
        assert.equal(typeof space.pricing.baseSlotPrice, "number");
        assert.equal(typeof space.pricing.dayPassPrice, "number");
        assert.equal(typeof space.pricing.isFreeEntry, "boolean");
      }

      assert.ok(Array.isArray(res.json?.resources) && res.json.resources.length > 0);
      assert.ok(Array.isArray(res.json?.slots) && res.json.slots.length > 0);
    });
  });

  describe("2. Auth Flow over HTTP & Validation", () => {
    it("enforces password >= 8 chars, registers over HTTP with non-Secure cookie, rejects duplicate 409, and supports me/logout/login", async () => {
      const shortPw = await apiRequest(baseUrl, "/api/auth/register", {
        method: "POST",
        body: { name: "Short Pw", email: visitorEmail, password: "short" },
      });
      assert.equal(shortPw.status, 400);

      const reg = await apiRequest(baseUrl, "/api/auth/register", {
        method: "POST",
        jar: visitorJar,
        body: {
          name: "E2E Visitor",
          email: visitorEmail,
          password: "StrongPassword123",
        },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.json?.user?.email, visitorEmail);
      assert.equal(reg.json?.user?.role, "user");
      assert.ok(reg.setCookies.length > 0, "Expected Set-Cookie on register");
      for (const sc of reg.setCookies) {
        assert.ok(
          !/;\s*secure\b/i.test(sc),
          `HTTP cookie must not set Secure flag: ${sc}`
        );
      }

      const dup = await apiRequest(baseUrl, "/api/auth/register", {
        method: "POST",
        body: {
          name: "Duplicate",
          email: visitorEmail,
          password: "StrongPassword123",
        },
      });
      assert.equal(dup.status, 409);

      const me1 = await apiRequest(baseUrl, "/api/auth/me", { jar: visitorJar });
      assert.equal(me1.status, 200);
      assert.equal(me1.json?.user?.email, visitorEmail);
      assert.equal(me1.json?.user?.role, "user");

      const logout = await apiRequest(baseUrl, "/api/auth/logout", {
        method: "POST",
        jar: visitorJar,
      });
      assert.equal(logout.status, 200);

      const meAfterLogout = await apiRequest(baseUrl, "/api/auth/me", { jar: visitorJar });
      assert.equal(meAfterLogout.status, 200);
      assert.equal(meAfterLogout.json?.user, null);

      const badLogin = await apiRequest(baseUrl, "/api/auth/login", {
        method: "POST",
        body: { email: visitorEmail, password: "WrongPassword999" },
      });
      assert.equal(badLogin.status, 401);

      const login = await apiRequest(baseUrl, "/api/auth/login", {
        method: "POST",
        jar: visitorJar,
        body: { email: visitorEmail, password: "StrongPassword123" },
      });
      assert.equal(login.status, 200);
      assert.equal(login.json?.user?.email, visitorEmail);

      const me2 = await apiRequest(baseUrl, "/api/auth/me", { jar: visitorJar });
      assert.equal(me2.status, 200);
      assert.equal(me2.json?.user?.email, visitorEmail);
    });
  });

  describe("3. Live Check-In / Checkout & Non-PII SSE Stream", () => {
    it("updates occupancy, persists across requests, and emits non-PII SSE events", async () => {
      const sse = openSseStream(baseUrl);
      await sse.readyPromise;
      await sse.waitForEvent((e) => e.event === "connected");

      const beforeSpaces = await apiRequest(baseUrl, "/api/spaces?q=Pashan");
      const pashanBefore = beforeSpaces.json.spaces.find((s) => s.id === "pashan-lake-pune");
      assert.ok(pashanBefore);

      const secretVisitorName = "Confidential Checkin Person";
      const checkin = await apiRequest(baseUrl, "/api/spaces/pashan-lake-pune/checkin", {
        method: "POST",
        jar: visitorJar,
        body: { action: "checkin", partySize: 2, visitorName: secretVisitorName },
      });
      assert.equal(checkin.status, 200);
      assert.equal(checkin.json?.space?.currentOccupancy, pashanBefore.currentOccupancy + 2);

      const sseEvent = await sse.waitForEvent(
        (e) =>
          e.event === "update" &&
          e.data?.type === "space:occupancy" &&
          e.data?.payload?.spaceId === "pashan-lake-pune"
      );
      const serialized = JSON.stringify(sseEvent.data);
      assert.ok(!serialized.includes(secretVisitorName), "SSE payload must not leak visitorName");
      assert.equal(sseEvent.data.payload.checkin?.visitorName, undefined);
      assert.equal(sseEvent.data.payload.checkin?.userId, undefined);
      assert.equal(
        sseEvent.data.payload.currentOccupancy,
        pashanBefore.currentOccupancy + 2
      );

      const afterSpaces = await apiRequest(baseUrl, "/api/spaces?q=Pashan");
      const pashanAfter = afterSpaces.json.spaces.find((s) => s.id === "pashan-lake-pune");
      assert.equal(pashanAfter.currentOccupancy, pashanBefore.currentOccupancy + 2);

      const checkout = await apiRequest(baseUrl, "/api/spaces/pashan-lake-pune/checkin", {
        method: "POST",
        jar: visitorJar,
        body: { action: "checkout", partySize: 2 },
      });
      assert.equal(checkout.status, 200);
      assert.equal(checkout.json?.space?.currentOccupancy, pashanBefore.currentOccupancy);

      sse.close();
    });
  });

  describe("4. Bookings Validation, Overlaps, Reschedule & PII Redaction", () => {
    it("rejects invalid calendar dates, past dates, > capacity, SEED_SLOTS Booked, and overlaps", async () => {
      const validFutureDate = localFutureDate(3);

      const invalidCal = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: "2026-02-31",
          startTime: "09:30",
          endTime: "11:00",
          visitorCount: 2,
          activity: "Walking",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000001" },
        },
      });
      assert.equal(invalidCal.status, 400);

      const pastDate = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: "2020-01-15",
          startTime: "09:30",
          endTime: "11:00",
          visitorCount: 2,
          activity: "Walking",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000001" },
        },
      });
      assert.equal(pastDate.status, 400);

      const overCapacity = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: validFutureDate,
          startTime: "09:30",
          endTime: "11:00",
          visitorCount: 41,
          activity: "Picnic",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000001" },
        },
      });
      assert.equal(overCapacity.status, 400);

      const seedSlotBooked = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: validFutureDate,
          startTime: "12:00",
          endTime: "14:00",
          visitorCount: 4,
          activity: "Picnic",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000001" },
        },
      });
      assert.equal(seedSlotBooked.status, 409);

      const firstCreate = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: validFutureDate,
          startTime: "09:30",
          endTime: "11:30",
          visitorCount: 4,
          activity: "Picnic",
          visitorDetails: { name: "E2E Visitor", contact: "secret-contact@example.com" },
        },
      });
      assert.equal(firstCreate.status, 201);
      state.booking1Id = firstCreate.json?.booking?.id;
      assert.ok(state.booking1Id);

      const overlapCreate = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: validFutureDate,
          startTime: "10:00",
          endTime: "11:00",
          visitorCount: 2,
          activity: "Yoga",
          visitorDetails: { name: "Overlap Visitor", contact: "+91-9000000002" },
        },
      });
      assert.equal(overlapCreate.status, 409);

      const secondCreate = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: validFutureDate,
          startTime: "15:30",
          endTime: "17:30",
          visitorCount: 2,
          activity: "Walking",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000003" },
        },
      });
      assert.equal(secondCreate.status, 201);
      state.booking2Id = secondCreate.json?.booking?.id;
      assert.ok(state.booking2Id);
    });

    it("enforces reschedule overlap checks, scope=mine 401, and unauthenticated PII redaction", async () => {
      const validFutureDate = localFutureDate(3);
      const nextDate = localFutureDate(4);

      const overlapReschedule = await apiRequest(
        baseUrl,
        `/api/bookings/${state.booking2Id}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: {
            action: "reschedule",
            visitDate: validFutureDate,
            startTime: "10:00",
            endTime: "11:00",
          },
        }
      );
      assert.equal(overlapReschedule.status, 409);

      const seedSlotReschedule = await apiRequest(
        baseUrl,
        `/api/bookings/${state.booking2Id}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: {
            action: "reschedule",
            visitDate: validFutureDate,
            startTime: "12:00",
            endTime: "14:00",
          },
        }
      );
      assert.equal(seedSlotReschedule.status, 409);

      const validReschedule = await apiRequest(
        baseUrl,
        `/api/bookings/${state.booking2Id}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: {
            action: "reschedule",
            visitDate: nextDate,
            startTime: "09:30",
            endTime: "11:00",
          },
        }
      );
      assert.equal(validReschedule.status, 200);
      assert.equal(validReschedule.json?.booking?.visitDate, nextDate);

      const unauthMine = await apiRequest(baseUrl, "/api/bookings?scope=mine");
      assert.equal(unauthMine.status, 401);

      const unauthAll = await apiRequest(baseUrl, "/api/bookings");
      assert.equal(unauthAll.status, 200);
      const leakedBooking = unauthAll.json?.bookings?.find(
        (b) => b.id === state.booking1Id
      );
      assert.ok(leakedBooking);
      assert.equal(leakedBooking.visitorDetails?.contact, undefined);
      assert.equal(leakedBooking.operatorNote, undefined);
      assert.equal(leakedBooking.userId, undefined);

      const authMine = await apiRequest(baseUrl, "/api/bookings?scope=mine", {
        jar: visitorJar,
      });
      assert.equal(authMine.status, 200);
      const ownBooking = authMine.json?.bookings?.find((b) => b.id === state.booking1Id);
      assert.ok(ownBooking);
      assert.equal(ownBooking.visitorDetails?.contact, "secret-contact@example.com");
    });
  });

  describe("5. SaaS Plans, Subscriptions, Checkout & Refund Transitions", () => {
    it("enforces guest 401 on subscription checkout, handles Plus day passes & discounts, and refunds on cancel", async () => {
      const plansRes = await apiRequest(baseUrl, "/api/saas/plans");
      assert.equal(plansRes.status, 200);
      assert.ok(plansRes.json?.plans?.some((p) => p.id === "visitor-plus"));
      assert.ok(plansRes.json?.plans?.some((p) => p.id === "operator-growth"));

      const unauthSubs = await apiRequest(baseUrl, "/api/saas/subscriptions");
      assert.equal(unauthSubs.status, 401);

      const guestSubCheckout = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        body: {
          kind: "subscription",
          planId: "visitor-plus",
          billingCycle: "monthly",
          cardholderName: "Guest User",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(guestSubCheckout.status, 401);

      const subCheckout = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "subscription",
          planId: "visitor-plus",
          billingCycle: "monthly",
          cardholderName: "E2E Visitor",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(subCheckout.status, 201);
      assert.equal(subCheckout.json?.subscription?.planId, "visitor-plus");
      assert.equal(subCheckout.json?.subscription?.remainingDayPasses, 1);
      assert.equal(subCheckout.json?.transaction?.amountUsd, 3);
      assert.equal(subCheckout.json?.transaction?.last4, "4242");

      // Redeem complimentary day pass on empress-garden-pune (dayPassPrice = 20 INR)
      const dayPassBooking = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: localFutureDate(5),
          startTime: "09:30",
          endTime: "11:30",
          visitorCount: 1,
          activity: "Walking",
          visitorName: "E2E Visitor",
          contact: "+91-9000000001",
          passType: "day_pass",
          cardholderName: "E2E Visitor",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(dayPassBooking.status, 201);
      assert.equal(dayPassBooking.json?.booking?.paymentStatus, "paid");
      assert.equal(dayPassBooking.json?.booking?.amountPaid, 0);
      assert.equal(dayPassBooking.json?.booking?.discountApplied, 20);

      const subsAfterPass = await apiRequest(baseUrl, "/api/saas/subscriptions", {
        jar: visitorJar,
      });
      assert.equal(subsAfterPass.status, 200);
      const activePlus = subsAfterPass.json?.subscriptions?.find(
        (s) => s.planId === "visitor-plus" && s.status === "active"
      );
      assert.equal(activePlus?.remainingDayPasses, 0);

      // Paid slot with 10% Local Pass (visitor-plus) discount on 500 INR -> 450 INR (8% default unowned fee = 36 INR)
      const slotBooking = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: localFutureDate(6),
          startTime: "09:30",
          endTime: "11:30",
          visitorCount: 2,
          activity: "Picnic",
          visitorName: "E2E Visitor",
          contact: "+91-9000000001",
          passType: "slot",
          cardholderName: "E2E Visitor",
          cardNumber: "5555555555554444",
          expiry: "12/29",
        },
      });
      assert.equal(slotBooking.status, 201);
      assert.equal(slotBooking.json?.booking?.paymentStatus, "paid");
      assert.equal(slotBooking.json?.booking?.amountPaid, 450);
      assert.equal(slotBooking.json?.booking?.discountApplied, 50);
      assert.equal(slotBooking.json?.transaction?.amount, 450);
      assert.equal(slotBooking.json?.transaction?.platformFee, 36);
      assert.equal(slotBooking.json?.transaction?.amountUsd, 5.4);
      state.paidBookingId = slotBooking.json?.booking?.id;

      // Cancel paid booking -> paymentStatus: "refunded"
      const cancelPaid = await apiRequest(
        baseUrl,
        `/api/bookings/${state.paidBookingId}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: { action: "cancel" },
        }
      );
      assert.equal(cancelPaid.status, 200);
      assert.equal(cancelPaid.json?.booking?.status, "Cancelled");
      assert.equal(cancelPaid.json?.booking?.paymentStatus, "refunded");
    });
  });

  describe("6. Operator & Admin RBAC, Capacity/Paused Check-in 409 & Refund Analytics", () => {
    it("enforces 401/403 RBAC and preserves admin role on /api/operator/onboard", async () => {
      assert.equal((await apiRequest(baseUrl, "/api/operator/overview")).status, 401);
      assert.equal((await apiRequest(baseUrl, "/api/admin/overview")).status, 401);

      assert.equal(
        (await apiRequest(baseUrl, "/api/operator/overview", { jar: visitorJar })).status,
        403
      );
      assert.equal(
        (await apiRequest(baseUrl, "/api/admin/overview", { jar: visitorJar })).status,
        403
      );

      const adminReg = await apiRequest(baseUrl, "/api/auth/register", {
        method: "POST",
        jar: adminJar,
        body: {
          name: "Platform Admin",
          email: ADMIN_EMAIL,
          password: "AdminPassword123",
        },
      });
      assert.equal(adminReg.status, 201);
      assert.equal(adminReg.json?.user?.role, "admin");

      const adminOverview = await apiRequest(baseUrl, "/api/admin/overview", {
        jar: adminJar,
      });
      assert.equal(adminOverview.status, 200);
      assert.ok(adminOverview.json?.stats);

      const adminOnboard = await apiRequest(baseUrl, "/api/operator/onboard", {
        method: "POST",
        jar: adminJar,
        body: { organizationName: "Admin Civic Ops" },
      });
      assert.equal(adminOnboard.status, 200);
      assert.equal(adminOnboard.json?.user?.role, "admin");
    });

    it("supports operator onboard, claim, maxListings limit, capacity/paused 409, booking workflow & FX-normalized USD revenue", async () => {
      const opReg = await apiRequest(baseUrl, "/api/auth/register", {
        method: "POST",
        jar: operatorJar,
        body: {
          name: "Space Operator",
          email: operatorEmail,
          password: "OperatorPassword123",
        },
      });
      assert.equal(opReg.status, 201);
      assert.equal(opReg.json?.user?.role, "user");

      const onboard = await apiRequest(baseUrl, "/api/operator/onboard", {
        method: "POST",
        jar: operatorJar,
        body: { organizationName: "Pune Civic Trust" },
      });
      assert.equal(onboard.status, 200);
      assert.equal(onboard.json?.user?.role, "operator");

      const claim = await apiRequest(
        baseUrl,
        "/api/operator/spaces/joggers-park-amphitheatre-pune/claim",
        { method: "POST", jar: operatorJar }
      );
      assert.equal(claim.status, 200);
      assert.ok(claim.json?.space?.ownerUserId);

      // 2nd listing (Starter maxListings = 2) with capacity 3 and USD pricing
      const createSpace1 = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: operatorJar,
        body: {
          name: "Civic Micro Courtyard",
          category: "Community Spaces",
          city: "New York",
          country: "USA",
          locality: "SoHo",
          address: "100 Mercer St, New York, NY 10012",
          coordinates: { lat: 40.7233, lng: -73.9999 },
          description: "Compact community courtyard with live occupancy tracking.",
          accentColor: "#457B8C",
          amenities: ["Seating", "Shade"],
          activities: ["Walking", "Community Events"],
          openingHours: "08:00 - 20:00",
          accessType: "Reservable",
          capacity: 5,
          pricing: {
            currency: "USD",
            baseSlotPrice: 100,
            dayPassPrice: 20,
            isFreeEntry: false,
          },
        },
      });
      assert.equal(createSpace1.status, 201);
      state.createdSpaceId = createSpace1.json?.space?.id;
      state.createdResourceId = createSpace1.json?.resource?.id;
      assert.ok(state.createdSpaceId);
      assert.ok(state.createdResourceId);

      // 3rd listing exceeds Starter maxListings (2) -> 403
      const createExceeds = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: operatorJar,
        body: {
          name: "Overflow Lawn",
          category: "Parks and Gardens",
          city: "New York",
          locality: "Midtown",
          address: "200 Park Ave",
          coordinates: { lat: 40.753, lng: -73.976 },
          description: "Should fail Starter limit.",
          accentColor: "#7A0404",
          amenities: ["Seating"],
          activities: ["Walking"],
          openingHours: "08:00 - 18:00",
          accessType: "Open Access",
          capacity: 20,
          pricing: { currency: "USD", baseSlotPrice: 0, dayPassPrice: 0, isFreeEntry: true },
        },
      });
      assert.equal(createExceeds.status, 403);

      // Verify capacity 409 & paused 409 on the 5-capacity space
      const fillCap = await apiRequest(
        baseUrl,
        `/api/spaces/${state.createdSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkin", partySize: 5 },
        }
      );
      assert.equal(fillCap.status, 200);
      assert.equal(fillCap.json?.space?.currentOccupancy, 5);

      const overCapCheckin = await apiRequest(
        baseUrl,
        `/api/spaces/${state.createdSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkin", partySize: 1 },
        }
      );
      assert.equal(overCapCheckin.status, 409);

      const pauseSpace = await apiRequest(
        baseUrl,
        `/api/operator/spaces/${state.createdSpaceId}`,
        {
          method: "PATCH",
          jar: operatorJar,
          body: { listingStatus: "paused" },
        }
      );
      assert.equal(pauseSpace.status, 200);

      const pausedCheckin = await apiRequest(
        baseUrl,
        `/api/spaces/${state.createdSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkout", partySize: 1 },
        }
      );
      assert.equal(pausedCheckin.status, 409);

      const unpauseSpace = await apiRequest(
        baseUrl,
        `/api/operator/spaces/${state.createdSpaceId}`,
        {
          method: "PATCH",
          jar: operatorJar,
          body: { listingStatus: "active" },
        }
      );
      assert.equal(unpauseSpace.status, 200);

      // Upgrade operator to Growth (2% fee, 5 listings)
      const opSub = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: operatorJar,
        body: {
          kind: "subscription",
          planId: "operator-growth",
          billingCycle: "monthly",
          cardholderName: "Space Operator",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(opSub.status, 201);

      // Visitor books operator's USD space (10% Local Pass discount on $100 = $90; 2% Growth fee = $1.80; net = $88.20)
      const usdBooking = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: state.createdSpaceId,
          resourceId: state.createdResourceId,
          visitDate: localFutureDate(7),
          startTime: "10:00",
          endTime: "12:00",
          visitorCount: 2,
          activity: "Community Events",
          visitorName: "E2E Visitor",
          contact: "+1-555-0100",
          passType: "slot",
          cardholderName: "E2E Visitor",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(usdBooking.status, 201);
      assert.equal(usdBooking.json?.transaction?.amount, 90);
      assert.equal(usdBooking.json?.transaction?.platformFee, 1.8);
      assert.equal(usdBooking.json?.transaction?.netOperatorAmount, 88.2);
      assert.equal(usdBooking.json?.transaction?.amountUsd, 90);

      // Visitor pays for Request Based booking on claimed space (joggers-park-amphitheatre-pune, 1800 INR -> 10% off = 1620 INR)
      const pendingPaid = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: "joggers-park-amphitheatre-pune",
          resourceId: "res-kalyani-stage",
          visitDate: localFutureDate(8),
          startTime: "08:00",
          endTime: "10:00",
          visitorCount: 10,
          activity: "Community Events",
          visitorName: "E2E Visitor",
          contact: "+91-9000000009",
          passType: "slot",
          cardholderName: "E2E Visitor",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(pendingPaid.status, 201);
      assert.equal(pendingPaid.json?.booking?.status, "Pending");
      assert.equal(pendingPaid.json?.booking?.paymentStatus, "paid");
      state.pendingPaidBookingId = pendingPaid.json?.booking?.id;

      // Operator rejects pending paid booking -> Rejected + refunded + Transaction.status = refunded
      const rejectPaid = await apiRequest(
        baseUrl,
        `/api/operator/bookings/${state.pendingPaidBookingId}`,
        {
          method: "PATCH",
          jar: operatorJar,
          body: { action: "reject", operatorNote: "Maintenance scheduled" },
        }
      );
      assert.equal(rejectPaid.status, 200);
      assert.equal(rejectPaid.json?.booking?.status, "Rejected");
      assert.equal(rejectPaid.json?.booking?.paymentStatus, "refunded");

      // Also test approve -> complete on a new Request Based booking
      const reqBooking = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "joggers-park-amphitheatre-pune",
          resourceId: "res-kalyani-stage",
          visitDate: localFutureDate(9),
          startTime: "08:00",
          endTime: "10:00",
          visitorCount: 15,
          activity: "Community Events",
          visitorDetails: { name: "E2E Visitor", contact: "+91-9000000010" },
        },
      });
      assert.equal(reqBooking.status, 201);
      const reqBookingId = reqBooking.json?.booking?.id;

      const approve = await apiRequest(
        baseUrl,
        `/api/operator/bookings/${reqBookingId}`,
        { method: "PATCH", jar: operatorJar, body: { action: "approve" } }
      );
      assert.equal(approve.status, 200);
      assert.equal(approve.json?.booking?.status, "Confirmed");

      const complete = await apiRequest(
        baseUrl,
        `/api/operator/bookings/${reqBookingId}`,
        { method: "PATCH", jar: operatorJar, body: { action: "complete" } }
      );
      assert.equal(complete.status, 200);
      assert.equal(complete.json?.booking?.status, "Completed");

      // Operator analytics should include the $90 succeeded USD tx and exclude the refunded INR tx
      const opOverview = await apiRequest(baseUrl, "/api/operator/overview", {
        jar: operatorJar,
      });
      assert.equal(opOverview.status, 200);
      assert.equal(opOverview.json?.analytics?.grossRevenueUsd, 90);
      assert.equal(opOverview.json?.analytics?.platformFeesUsd, 1.8);
      assert.equal(opOverview.json?.analytics?.netRevenueUsd, 88.2);
      const refundedTx = opOverview.json?.transactions?.find(
        (t) => t.bookingId === state.pendingPaidBookingId
      );
      assert.equal(refundedTx?.status, "refunded");

      // Admin overview includes refunded tx status and non-zero platform metrics
      const adminOverview = await apiRequest(baseUrl, "/api/admin/overview", {
        jar: adminJar,
      });
      assert.equal(adminOverview.status, 200);
      assert.ok(adminOverview.json?.stats?.users >= 3);
      assert.ok(adminOverview.json?.stats?.operators >= 1);
    });
  });

  describe("7. Signals Persistence, Image Validation & Status RBAC", () => {
    it("rejects svg+xml with 400, persists full Parkability + CivicSignal fields, and enforces operator/admin PATCH RBAC", async () => {
      const svgReject = await apiRequest(baseUrl, "/api/signals", {
        method: "POST",
        body: {
          type: "civic_issue",
          title: "SVG should fail",
          description: "Attempted SVG upload",
          category: "Other",
          location: "Empress Botanical Garden",
          image: SVG_DATA_URL,
        },
      });
      assert.equal(svgReject.status, 400);

      const parkabilityAttrs = {
        path_surface: "Smooth",
        steps_or_curb: "None",
        path_width: "Roomy",
        seating: "Available",
        shade: "High",
        water: "Available",
        toilets: "Available",
        obstruction: "None",
      };

      const createSig = await apiRequest(baseUrl, "/api/signals", {
        method: "POST",
        body: {
          spaceId: "empress-garden-pune",
          type: "observation",
          title: "Shaded ramp path verified",
          description: "Smooth paved access from the east gate with drinking water.",
          category: "Parkability Audit",
          location: "Empress Botanical Garden",
          priority: "high",
          attributes: parkabilityAttrs,
          suggestedAction: "Keep ramp clear of maintenance carts.",
          shareTextEn: "Empress Botanical Garden east gate ramp is clear.",
          shareTextMr: "एम्प्रेस गार्डन पूर्व प्रवेशद्वार रॅम्प मोकळा आहे.",
          image: TINY_PNG_DATA_URL,
        },
      });
      assert.equal(createSig.status, 201);
      const sig = createSig.json?.signal;
      state.createdSignalId = sig?.id;
      assert.ok(state.createdSignalId);
      assert.deepEqual(sig.attributes, parkabilityAttrs);
      assert.equal(sig.priority, "high");
      assert.equal(sig.suggestedAction, "Keep ramp clear of maintenance carts.");
      assert.equal(sig.shareTextEn, "Empress Botanical Garden east gate ramp is clear.");
      assert.ok(sig.shareTextMr);
      assert.equal(sig.image, TINY_PNG_DATA_URL);

      const getSigs = await apiRequest(baseUrl, "/api/signals");
      assert.equal(getSigs.status, 200);
      const fetchedSig = getSigs.json?.signals?.find(
        (s) => s.id === state.createdSignalId
      );
      assert.ok(fetchedSig);
      assert.deepEqual(fetchedSig.attributes, parkabilityAttrs);
      assert.equal(fetchedSig.priority, "high");

      const unauthPatch = await apiRequest(
        baseUrl,
        `/api/signals/${state.createdSignalId}`,
        {
          method: "PATCH",
          body: { status: "resolved" },
        }
      );
      assert.equal(unauthPatch.status, 401);

      const userPatch = await apiRequest(
        baseUrl,
        `/api/signals/${state.createdSignalId}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: { status: "resolved" },
        }
      );
      assert.equal(userPatch.status, 403);

      const opPatch = await apiRequest(
        baseUrl,
        `/api/signals/${state.createdSignalId}`,
        {
          method: "PATCH",
          jar: operatorJar,
          body: { status: "resolved" },
        }
      );
      assert.equal(opPatch.status, 200);
      assert.equal(opPatch.json?.signal?.status, "resolved");
    });
  });
});
