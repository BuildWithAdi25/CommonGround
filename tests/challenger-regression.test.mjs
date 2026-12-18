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

const FX_TO_USD = {
  USD: 1,
  INR: 0.012,
  GBP: 1.27,
  SGD: 0.75,
  JPY: 0.0067,
  EUR: 1.09,
  AUD: 0.65,
};

const SVG_DATA_URL_BASE64 =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==";
const SVG_DATA_URL_RAW =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'></svg>";

function round2(n) {
  return Math.round(n * 100) / 100;
}

function refToUsd(amount, currency) {
  const rate = FX_TO_USD[currency.toUpperCase()] ?? 1;
  return round2(amount * rate);
}

function localDateOffset(daysAhead) {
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
      const maxAgeAttr = attrs
        .map((a) => a.toLowerCase())
        .find((a) => a.startsWith("max-age="));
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

  if (jar) jar.capture(res);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

function openSseClient(baseUrl) {
  const controller = new AbortController();
  const events = [];
  const waiters = [];
  let readerRef = null;

  const notify = (evt) => {
    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      const w = waiters[i];
      if (w.predicate(evt)) {
        clearTimeout(w.timer);
        waiters.splice(i, 1);
        w.resolve(evt);
      }
    }
  };

  const readyPromise = (async () => {
    const res = await fetch(`${baseUrl}/api/live`, {
      headers: { Accept: "text/event-stream" },
      signal: controller.signal,
    });
    assert.equal(res.status, 200);
    const reader = res.body.getReader();
    readerRef = reader;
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
              // keep raw
            }
            const evt = { event: eventName, data: parsed, rawData };
            events.push(evt);
            notify(evt);
          }
        }
      } catch {
        // Closed via abort or cancel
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
        reject(new Error(`SSE timeout after ${timeoutMs}ms`));
      }, timeoutMs);
      waiters.push({ predicate, resolve, timer });
    });
  }

  function abort() {
    controller.abort();
  }

  async function cancelReader() {
    try {
      await readerRef?.cancel();
    } catch {
      // ignore
    }
  }

  return { readyPromise, events, waitForEvent, abort, cancelReader };
}

describe("CommonGround Challenger Empirical Regression Suite", () => {
  let baseUrl = "";
  let serverProc = null;
  let serverLogs = "";
  let hadOriginalDb = false;
  let originalDbContent = null;

  const suffix = Date.now().toString(36);
  const adminJar = new CookieJar();
  const opRaceJar = new CookieJar();
  const opStarterJar = new CookieJar();
  const opGrowthJar = new CookieJar();
  const opEnterpriseJar = new CookieJar();
  const visitorJar = new CookieJar();

  let raceSpaceId = null;

  before(async () => {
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
    childEnv.SESSION_SECRET = "challenger-regression-secret-min-32-bytes";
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
          `Next server exited prematurely (${serverProc.exitCode}):\n${serverLogs}`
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
    assert.ok(healthy, `Server failed health check:\n${serverLogs}`);

    // Register actors needed across probes
    const adminReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: adminJar,
      body: {
        name: "Challenger Admin",
        email: ADMIN_EMAIL,
        password: "AdminPassword123!",
      },
    });
    assert.equal(adminReg.status, 201);

    const starterReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: opStarterJar,
      body: {
        name: "Starter Op",
        email: `starter.${suffix}@example.com`,
        password: "Password123!",
        accountType: "operator",
        organizationName: "Starter Trust",
      },
    });
    assert.equal(starterReg.status, 201);

    const raceOpReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: opRaceJar,
      body: {
        name: "Race Op",
        email: `raceop.${suffix}@example.com`,
        password: "Password123!",
        accountType: "operator",
        organizationName: "Race Ops",
      },
    });
    assert.equal(raceOpReg.status, 201);

    const growthReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: opGrowthJar,
      body: {
        name: "Growth Op",
        email: `growth.${suffix}@example.com`,
        password: "Password123!",
        accountType: "operator",
        organizationName: "Growth Trust",
      },
    });
    assert.equal(growthReg.status, 201);

    const entReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: opEnterpriseJar,
      body: {
        name: "Enterprise Op",
        email: `enterprise.${suffix}@example.com`,
        password: "Password123!",
        accountType: "operator",
        organizationName: "Enterprise Parks",
      },
    });
    assert.equal(entReg.status, 201);

    const visReg = await apiRequest(baseUrl, "/api/auth/register", {
      method: "POST",
      jar: visitorJar,
      body: {
        name: "Probe Visitor",
        email: `visitor.${suffix}@example.com`,
        password: "Password123!",
      },
    });
    assert.equal(visReg.status, 201);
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

    if (hadOriginalDb && originalDbContent !== null) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, originalDbContent, "utf8");
    } else if (fs.existsSync(DB_FILE)) {
      fs.unlinkSync(DB_FILE);
    }
  });

  describe("1. Concurrency & Race Probes", () => {
    it("1A. 10 parallel check-ins against capacity - currentOccupancy = 3 yield exactly 3x 200 and 7x 409 without overshoot", async () => {
      const createRes = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: opRaceJar,
        body: {
          name: "Race Checkin Pavilion",
          category: "Community Spaces",
          city: "Pune",
          address: "10 Race Way",
          description: "Space with capacity 5 for race check-in testing.",
          accessType: "Open Access",
          capacity: 5,
          pricing: {
            currency: "INR",
            baseSlotPrice: 0,
            dayPassPrice: 0,
            isFreeEntry: true,
          },
        },
      });
      assert.equal(createRes.status, 201);
      raceSpaceId = createRes.json.space.id;

      // Seed occupancy to 2 so remaining capacity is exactly 3 (5 - 2 = 3)
      const preCheckin = await apiRequest(
        baseUrl,
        `/api/spaces/${raceSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkin", partySize: 2, visitorName: "Initial Pair" },
        }
      );
      assert.equal(preCheckin.status, 200);
      assert.equal(preCheckin.json.space.currentOccupancy, 2);

      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, idx) =>
          apiRequest(baseUrl, `/api/spaces/${raceSpaceId}/checkin`, {
            method: "POST",
            body: {
              action: "checkin",
              partySize: 1,
              visitorName: `Racer ${idx + 1}`,
            },
          })
        )
      );

      const okCount = responses.filter((r) => r.status === 200).length;
      const conflictCount = responses.filter((r) => r.status === 409).length;
      assert.equal(okCount, 3, `Expected 3 x 200, got statuses: ${responses.map((r) => r.status)}`);
      assert.equal(conflictCount, 7, `Expected 7 x 409, got statuses: ${responses.map((r) => r.status)}`);

      const afterRes = await apiRequest(baseUrl, "/api/spaces?q=Race+Checkin+Pavilion");
      const spaceAfter = afterRes.json.spaces.find((s) => s.id === raceSpaceId);
      assert.equal(spaceAfter.currentOccupancy, 5);
      assert.equal(spaceAfter.currentOccupancy, spaceAfter.capacity);
    });

    it("1B. 6 parallel POST /api/bookings for identical resource/date/time yield exactly 1x 201 and 5x 409", async () => {
      const targetDate = localDateOffset(10);
      const responses = await Promise.all(
        Array.from({ length: 6 }, (_, idx) =>
          apiRequest(baseUrl, "/api/bookings", {
            method: "POST",
            jar: visitorJar,
            body: {
              spaceId: "lalbagh-bengaluru",
              resourceId: "res-lalbagh-lawn",
              visitDate: targetDate,
              startTime: "07:00",
              endTime: "09:00",
              visitorCount: 3,
              activity: "Walking",
              visitorDetails: {
                name: `Concurrent Booker ${idx + 1}`,
                contact: `+91-900001000${idx}`,
              },
            },
          })
        )
      );

      const createdCount = responses.filter((r) => r.status === 201).length;
      const conflictCount = responses.filter((r) => r.status === 409).length;
      assert.equal(createdCount, 1, `Expected 1 x 201, got ${responses.map((r) => r.status)}`);
      assert.equal(conflictCount, 5, `Expected 5 x 409, got ${responses.map((r) => r.status)}`);

      const listRes = await apiRequest(
        baseUrl,
        "/api/bookings?spaceId=lalbagh-bengaluru",
        { jar: adminJar }
      );
      const matching = listRes.json.bookings.filter(
        (b) =>
          b.resourceId === "res-lalbagh-lawn" &&
          b.visitDate === targetDate &&
          b.startTime === "07:00" &&
          b.status !== "Cancelled" &&
          b.status !== "Rejected"
      );
      assert.equal(matching.length, 1);
    });

    it("1C. 6 parallel POST /api/saas/checkout Mode B for identical resource/date/time yield exactly 1x 201 and 5x 409", async () => {
      const targetDate = localDateOffset(11);
      const responses = await Promise.all(
        Array.from({ length: 6 }, (_, idx) =>
          apiRequest(baseUrl, "/api/saas/checkout", {
            method: "POST",
            jar: visitorJar,
            body: {
              kind: "booking",
              spaceId: "central-park-nyc",
              resourceId: "res-central-park-field",
              visitDate: targetDate,
              startTime: "09:00",
              endTime: "11:00",
              visitorCount: 4,
              activity: "Sports",
              visitorName: `Checkout Racer ${idx + 1}`,
              contact: `+1-555-019${idx}`,
              passType: "slot",
              cardholderName: "Probe Visitor",
              cardNumber: "4242424242424242",
              expiry: "12/29",
            },
          })
        )
      );

      const createdCount = responses.filter((r) => r.status === 201).length;
      const conflictCount = responses.filter((r) => r.status === 409).length;
      assert.equal(createdCount, 1, `Expected 1 x 201, got ${responses.map((r) => r.status)}`);
      assert.equal(conflictCount, 5, `Expected 5 x 409, got ${responses.map((r) => r.status)}`);

      const adminRes = await apiRequest(baseUrl, "/api/admin/overview", {
        jar: adminJar,
      });
      const matchingTx = adminRes.json.recentTransactions.filter(
        (t) => t.kind === "booking" && t.spaceId === "central-park-nyc"
      );
      assert.equal(matchingTx.length, 1);
    });
  });

  describe("2. Boundary, Security & Reference-Differential Probes", () => {
    it("2A. Strips XSS/HTML injection across signals, bookings, and operator spaces, and rejects SVG data URLs with 400", async () => {
      // SVG rejections
      for (const svgUrl of [SVG_DATA_URL_BASE64, SVG_DATA_URL_RAW]) {
        const svgRes = await apiRequest(baseUrl, "/api/signals", {
          method: "POST",
          body: {
            type: "civic_issue",
            title: "Bad SVG upload",
            description: "Should fail validation",
            category: "Other",
            location: "Empress Botanical Garden",
            image: svgUrl,
          },
        });
        assert.equal(svgRes.status, 400);
      }

      // Pure tag title becomes empty -> 400
      const emptyTagSignal = await apiRequest(baseUrl, "/api/signals", {
        method: "POST",
        body: {
          type: "civic_issue",
          title: "<script></script>",
          description: "Valid description",
          category: "Other",
          location: "Park",
        },
      });
      assert.equal(emptyTagSignal.status, 400);

      // Signal XSS stripping
      const xssSig = await apiRequest(baseUrl, "/api/signals", {
        method: "POST",
        body: {
          type: "civic_issue",
          title: "<script>alert(1)</script>Broken Bench",
          description: "<img src=x onerror=alert(1)>Bench slat loose",
          category: "Maintenance",
          location: "<svg onload=alert(1)>North Gate",
          suggestedAction: "<b>Fix</b> slat",
          shareTextEn: "<iframe src='x'></iframe>Report",
        },
      });
      assert.equal(xssSig.status, 201);
      for (const field of [
        xssSig.json.signal.title,
        xssSig.json.signal.description,
        xssSig.json.signal.location,
        xssSig.json.signal.suggestedAction,
        xssSig.json.signal.shareTextEn,
      ]) {
        assert.ok(!field.includes("<") && !field.includes(">"), `HTML leaked in signal: ${field}`);
      }

      // Booking XSS stripping
      const xssBooking = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "vetal-tekdi-pune",
          visitDate: localDateOffset(12),
          startTime: "07:00",
          endTime: "08:30",
          visitorCount: 2,
          activity: "Walking",
          visitorDetails: {
            name: "<script>alert(1)</script>Asha",
            contact: "<img src=x>asha@example.com",
          },
        },
      });
      assert.equal(xssBooking.status, 201);
      assert.ok(!xssBooking.json.booking.visitorDetails.name.includes("<"));
      assert.ok(!xssBooking.json.booking.visitorDetails.contact.includes("<"));

      // Operator space XSS stripping + pure-tag rejection (using adminJar to bypass 2-listing Starter cap)
      const emptyTagSpace = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: adminJar,
        body: {
          name: "<script></script>",
          city: "Pune",
          address: "100 Main St",
          description: "Desc",
          accessType: "Open Access",
          capacity: 30,
        },
      });
      assert.equal(emptyTagSpace.status, 400);

      const xssSpace = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: adminJar,
        body: {
          name: "<script>alert(1)</script>East Plaza",
          city: "<b>Pune</b>",
          locality: "<i>Deccan</i>",
          address: "<img src=x>12 MG Road",
          description: "<svg onload=alert(1)>Clean open plaza",
          accessType: "Open Access",
          capacity: 40,
        },
      });
      assert.equal(xssSpace.status, 201);
      for (const field of [
        xssSpace.json.space.name,
        xssSpace.json.space.city,
        xssSpace.json.space.locality,
        xssSpace.json.space.address,
        xssSpace.json.space.description,
      ]) {
        assert.ok(!field.includes("<") && !field.includes(">"), `HTML leaked in space: ${field}`);
      }
    });

    it("2B. Enforces booking date/time/capacity boundaries, expired card 400, and non-negative finite pricing on operator spaces", async () => {
      const futureDate = localDateOffset(13);
      const invalidCases = [
        { visitDate: "2026-02-31", startTime: "09:30", endTime: "11:00", visitorCount: 2 },
        { visitDate: "2025-01-01", startTime: "09:30", endTime: "11:00", visitorCount: 2 },
        { visitDate: futureDate, startTime: "10:00", endTime: "10:00", visitorCount: 2 },
        { visitDate: futureDate, startTime: "11:00", endTime: "09:00", visitorCount: 2 },
        { visitDate: futureDate, startTime: "09:30", endTime: "11:00", visitorCount: 0 },
        { visitDate: futureDate, startTime: "09:30", endTime: "11:00", visitorCount: -1 },
        { visitDate: futureDate, startTime: "09:30", endTime: "11:00", visitorCount: 41 },
      ];

      for (const tc of invalidCases) {
        const res = await apiRequest(baseUrl, "/api/bookings", {
          method: "POST",
          jar: visitorJar,
          body: {
            spaceId: "empress-garden-pune",
            resourceId: "res-empress-lawn",
            ...tc,
            activity: "Walking",
            visitorDetails: { name: "Boundary Probe", contact: "+91-9000000001" },
          },
        });
        assert.equal(
          res.status,
          400,
          `Expected 400 for ${JSON.stringify(tc)}, got ${res.status}: ${res.text}`
        );
      }

      // Expired card (01/20) must be rejected 400
      const expiredCard = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: futureDate,
          startTime: "09:30",
          endTime: "11:30",
          visitorCount: 2,
          activity: "Walking",
          visitorName: "Expired Card Probe",
          contact: "+91-9000000001",
          passType: "slot",
          cardholderName: "Probe Visitor",
          cardNumber: "4242424242424242",
          expiry: "01/20",
        },
      });
      assert.equal(expiredCard.status, 400);

      // Negative and NaN pricing in POST /api/operator/spaces must be rejected with 400
      const negPricing = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: adminJar,
        body: {
          name: "Negative Price Probe",
          city: "Pune",
          address: "101 Boundary Ave",
          description: "Testing negative pricing input.",
          accessType: "Reservable",
          capacity: 30,
          pricing: {
            currency: "USD",
            baseSlotPrice: -50,
            dayPassPrice: -10,
            isFreeEntry: false,
          },
        },
      });
      assert.equal(negPricing.status, 400);

      const nanPricing = await apiRequest(baseUrl, "/api/operator/spaces", {
        method: "POST",
        jar: adminJar,
        body: {
          name: "NaN Price Probe",
          city: "Pune",
          address: "102 Boundary Ave",
          description: "Testing NaN pricing input.",
          accessType: "Reservable",
          capacity: 30,
          pricing: {
            currency: "USD",
            baseSlotPrice: "NaN",
            dayPassPrice: "not-a-number",
            isFreeEntry: false,
          },
        },
      });
      assert.equal(nanPricing.status, 400);

      // PATCH /api/operator/spaces/[id] must also reject negative/NaN pricing with 400
      const patchNegPricing = await apiRequest(
        baseUrl,
        `/api/operator/spaces/${raceSpaceId}`,
        {
          method: "PATCH",
          jar: opRaceJar,
          body: {
            accessType: "Reservable",
            pricing: {
              currency: "USD",
              baseSlotPrice: -25,
              dayPassPrice: 10,
              isFreeEntry: false,
            },
          },
        }
      );
      assert.equal(patchNegPricing.status, 400);

      const patchNanPricing = await apiRequest(
        baseUrl,
        `/api/operator/spaces/${raceSpaceId}`,
        {
          method: "PATCH",
          jar: opRaceJar,
          body: {
            accessType: "Reservable",
            pricing: {
              currency: "USD",
              baseSlotPrice: 25,
              dayPassPrice: "NaN",
              isFreeEntry: false,
            },
          },
        }
      );
      assert.equal(patchNanPricing.status, 400);
    });

    it("2C. GET /api/live handles concurrent SSE connect/disconnect cycles cleanly with zero PII leaks", async () => {
      const clients = Array.from({ length: 12 }, () => openSseClient(baseUrl));
      await Promise.all(clients.map((c) => c.readyPromise));
      await Promise.all(
        clients.map((c) => c.waitForEvent((e) => e.event === "connected"))
      );

      const secretVisitor = "TopSecretSseVisitorName";
      const checkinRes = await apiRequest(
        baseUrl,
        `/api/spaces/${raceSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkout", partySize: 1, visitorName: secretVisitor },
        }
      );
      assert.equal(checkinRes.status, 200);

      const received = await Promise.all(
        clients.map((c) =>
          c.waitForEvent(
            (e) =>
              e.event === "update" &&
              e.data?.type === "space:occupancy" &&
              e.data?.payload?.spaceId === raceSpaceId
          )
        )
      );
      for (const evt of received) {
        assert.ok(!evt.rawData.includes(secretVisitor), "SSE leaked visitorName");
        assert.equal(evt.data.payload.checkin?.visitorName, undefined);
        assert.equal(evt.data.payload.checkin?.userId, undefined);
      }

      // Disconnect half via AbortController and half via reader.cancel()
      await Promise.all(
        clients.map((c, idx) =>
          idx % 2 === 0 ? Promise.resolve(c.abort()) : c.cancelReader()
        )
      );
      await new Promise((r) => setTimeout(r, 100));

      // Verify fresh SSE client still receives updates cleanly after mass disconnects
      const freshClient = openSseClient(baseUrl);
      await freshClient.readyPromise;
      await freshClient.waitForEvent((e) => e.event === "connected");

      const secondCheckin = await apiRequest(
        baseUrl,
        `/api/spaces/${raceSpaceId}/checkin`,
        {
          method: "POST",
          body: { action: "checkin", partySize: 1, visitorName: "PostCycle" },
        }
      );
      assert.equal(secondCheckin.status, 200);
      const postEvt = await freshClient.waitForEvent(
        (e) =>
          e.event === "update" &&
          e.data?.type === "space:occupancy" &&
          e.data?.payload?.spaceId === raceSpaceId
      );
      assert.ok(!postEvt.rawData.includes("PostCycle"));
      freshClient.abort();
    });

    it("2D. Multi-currency FX math (JPY, INR, GBP, USD, SGD, AUD) + 8%/2%/0% operator fees + refund exclusion on overviews", async () => {
      // Upgrade Growth (2% fee) & Enterprise (0% fee) operators
      const growthSub = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: opGrowthJar,
        body: {
          kind: "subscription",
          planId: "operator-growth",
          billingCycle: "monthly",
          cardholderName: "Growth Op",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(growthSub.status, 201);

      const entSub = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: opEnterpriseJar,
        body: {
          kind: "subscription",
          planId: "operator-enterprise",
          billingCycle: "monthly",
          cardholderName: "Enterprise Op",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(entSub.status, 201);

      // Starter op (8% fee) owns JPY & INR spaces
      // Growth op (2% fee) owns GBP & USD spaces
      // Enterprise op (0% fee) owns SGD & AUD spaces
      const configs = [
        { jar: opStarterJar, feePct: 8, currency: "JPY", price: 500, name: "FX Tokyo Garden" },
        { jar: opStarterJar, feePct: 8, currency: "INR", price: 1000, name: "FX Pune Lawn" },
        { jar: opGrowthJar, feePct: 2, currency: "GBP", price: 100, name: "FX London Pitch" },
        { jar: opGrowthJar, feePct: 2, currency: "USD", price: 50, name: "FX NYC Court" },
        { jar: opEnterpriseJar, feePct: 0, currency: "SGD", price: 40, name: "FX Singapore Deck" },
        { jar: opEnterpriseJar, feePct: 0, currency: "AUD", price: 60, name: "FX Sydney Lawn" },
      ];

      const createdSpaces = [];
      for (const cfg of configs) {
        const res = await apiRequest(baseUrl, "/api/operator/spaces", {
          method: "POST",
          jar: cfg.jar,
          body: {
            name: cfg.name,
            category: "Parks and Gardens",
            city: "Global",
            address: "1 FX Blvd",
            description: `Multi-currency test space in ${cfg.currency}`,
            accessType: "Reservable",
            capacity: 40,
            pricing: {
              currency: cfg.currency,
              baseSlotPrice: cfg.price,
              dayPassPrice: cfg.price,
              isFreeEntry: false,
            },
          },
        });
        assert.equal(res.status, 201, `Failed creating ${cfg.name}: ${res.text}`);
        createdSpaces.push({ ...cfg, space: res.json.space, resource: res.json.resource });
      }

      const bookedResults = [];
      for (let i = 0; i < createdSpaces.length; i += 1) {
        const item = createdSpaces[i];
        const co = await apiRequest(baseUrl, "/api/saas/checkout", {
          method: "POST",
          jar: visitorJar,
          body: {
            kind: "booking",
            spaceId: item.space.id,
            resourceId: item.resource.id,
            visitDate: localDateOffset(14 + i),
            startTime: "08:00",
            endTime: "10:00",
            visitorCount: 2,
            activity: "Walking",
            visitorName: "FX Visitor",
            contact: "fx@example.com",
            passType: "slot",
            cardholderName: "FX Visitor",
            cardNumber: "4242424242424242",
            expiry: "12/29",
          },
        });
        assert.equal(co.status, 201, `Checkout failed for ${item.currency}: ${co.text}`);

        const tx = co.json.transaction;
        const expectedFee = round2(item.price * (item.feePct / 100));
        const expectedNet = round2(item.price - expectedFee);
        assert.equal(tx.currency, item.currency);
        assert.equal(tx.amount, item.price);
        assert.equal(tx.platformFee, expectedFee);
        assert.equal(tx.netOperatorAmount, expectedNet);
        assert.equal(tx.amountUsd, refToUsd(item.price, item.currency));
        assert.equal(tx.platformFeeUsd, refToUsd(expectedFee, item.currency));
        assert.equal(tx.netOperatorAmountUsd, refToUsd(expectedNet, item.currency));

        bookedResults.push({ item, booking: co.json.booking, tx });
      }

      // Create & cancel/refund an extra INR booking on Starter op's INR space to verify refund exclusion
      const inrItem = createdSpaces.find((c) => c.currency === "INR");
      const toRefund = await apiRequest(baseUrl, "/api/saas/checkout", {
        method: "POST",
        jar: visitorJar,
        body: {
          kind: "booking",
          spaceId: inrItem.space.id,
          resourceId: inrItem.resource.id,
          visitDate: localDateOffset(22),
          startTime: "08:00",
          endTime: "10:00",
          visitorCount: 2,
          activity: "Walking",
          visitorName: "Refund Visitor",
          contact: "refund@example.com",
          passType: "slot",
          cardholderName: "Refund Visitor",
          cardNumber: "4242424242424242",
          expiry: "12/29",
        },
      });
      assert.equal(toRefund.status, 201);

      const cancelRes = await apiRequest(
        baseUrl,
        `/api/bookings/${toRefund.json.booking.id}`,
        {
          method: "PATCH",
          jar: visitorJar,
          body: { action: "cancel" },
        }
      );
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.json.booking.paymentStatus, "refunded");

      // Check Starter overview (JPY 500 + INR 1000 active; INR 1000 refunded excluded)
      const starterOverview = await apiRequest(baseUrl, "/api/operator/overview", {
        jar: opStarterJar,
      });
      assert.equal(starterOverview.status, 200);
      const expectedStarterGrossUsd = round2(refToUsd(500, "JPY") + refToUsd(1000, "INR"));
      const expectedStarterFeeUsd = round2(refToUsd(40, "JPY") + refToUsd(80, "INR"));
      const expectedStarterNetUsd = round2(refToUsd(460, "JPY") + refToUsd(920, "INR"));
      assert.equal(starterOverview.json.analytics.grossRevenueUsd, expectedStarterGrossUsd);
      assert.equal(starterOverview.json.analytics.platformFeesUsd, expectedStarterFeeUsd);
      assert.equal(starterOverview.json.analytics.netRevenueUsd, expectedStarterNetUsd);
      assert.equal(starterOverview.json.analytics.revenueByCurrency.INR.gross, 1000);
      assert.equal(starterOverview.json.analytics.revenueByCurrency.JPY.gross, 500);

      // Check Growth overview (GBP 100 + USD 50 @ 2%)
      const growthOverview = await apiRequest(baseUrl, "/api/operator/overview", {
        jar: opGrowthJar,
      });
      assert.equal(growthOverview.status, 200);
      assert.equal(
        growthOverview.json.analytics.grossRevenueUsd,
        round2(refToUsd(100, "GBP") + refToUsd(50, "USD"))
      );
      assert.equal(
        growthOverview.json.analytics.platformFeesUsd,
        round2(refToUsd(2, "GBP") + refToUsd(1, "USD"))
      );
      assert.equal(
        growthOverview.json.analytics.netRevenueUsd,
        round2(refToUsd(98, "GBP") + refToUsd(49, "USD"))
      );

      // Check Enterprise overview (SGD 40 + AUD 60 @ 0%)
      const entOverview = await apiRequest(baseUrl, "/api/operator/overview", {
        jar: opEnterpriseJar,
      });
      assert.equal(entOverview.status, 200);
      assert.equal(
        entOverview.json.analytics.grossRevenueUsd,
        round2(refToUsd(40, "SGD") + refToUsd(60, "AUD"))
      );
      assert.equal(entOverview.json.analytics.platformFeesUsd, 0);
      assert.equal(
        entOverview.json.analytics.netRevenueUsd,
        entOverview.json.analytics.grossRevenueUsd
      );

      // Admin grossVolumeUsd must include all non-refunded transactions (subscriptions + bookings) and exclude refunded INR tx
      const adminRes = await apiRequest(baseUrl, "/api/admin/overview", {
        jar: adminJar,
      });
      assert.equal(adminRes.status, 200);
      const centralParkUsd = 25; // from test 1C
      const subsUsd = 19 + 49; // operator-growth ($19) + operator-enterprise ($49) in HEAD plansData.ts
      const allSixFxUsd = bookedResults.reduce((acc, r) => acc + r.tx.amountUsd, 0);
      assert.equal(
        adminRes.json.stats.grossVolumeUsd,
        round2(centralParkUsd + subsUsd + allSixFxUsd)
      );
    });

    it("2E. Future-date GET /api/spaces?date=<tomorrow> isolates today bookings while keeping permanently Booked slot-2 blocked", async () => {
      const today = localDateOffset(0);
      const tomorrow = localDateOffset(1);

      // Book slot-1 (09:30-11:30, cap 40) on res-empress-lawn for today at full capacity (40)
      const bookToday = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: today,
          startTime: "09:30",
          endTime: "11:30",
          visitorCount: 40,
          activity: "Yoga",
          visitorDetails: { name: "Today Full Group", contact: "+91-9000000088" },
        },
      });
      assert.equal(bookToday.status, 201);

      // Also book slot-3 (15:30-18:00, cap 40) for today with partial capacity (2 visitors)
      // and verify exclusive overlap marking marks slot-3 Booked today but Available tomorrow
      const bookPartialToday = await apiRequest(baseUrl, "/api/bookings", {
        method: "POST",
        jar: visitorJar,
        body: {
          spaceId: "empress-garden-pune",
          resourceId: "res-empress-lawn",
          visitDate: today,
          startTime: "15:30",
          endTime: "18:00",
          visitorCount: 2,
          activity: "Walking",
          visitorDetails: { name: "Today Partial Pair", contact: "+91-9000000089" },
        },
      });
      assert.equal(bookPartialToday.status, 201);

      const todaySpaces = await apiRequest(
        baseUrl,
        `/api/spaces?date=${today}&q=Empress`
      );
      assert.equal(todaySpaces.status, 200);
      const slot1Today = todaySpaces.json.slots.find((s) => s.id === "slot-1");
      const slot2Today = todaySpaces.json.slots.find((s) => s.id === "slot-2");
      const slot3Today = todaySpaces.json.slots.find((s) => s.id === "slot-3");
      assert.equal(slot1Today.status, "Booked");
      assert.equal(slot1Today.remainingCapacity, 0);
      assert.equal(slot2Today.status, "Booked");
      assert.equal(slot2Today.remainingCapacity, 0);
      assert.equal(
        slot3Today.status,
        "Booked",
        "Partial-capacity overlap on slot-3 today must mark it Booked matching POST /api/bookings"
      );
      assert.equal(slot3Today.remainingCapacity, 0);

      const tomorrowSpaces = await apiRequest(
        baseUrl,
        `/api/spaces?date=${tomorrow}&q=Empress`
      );
      assert.equal(tomorrowSpaces.status, 200);
      const slot1Tomorrow = tomorrowSpaces.json.slots.find(
        (s) => s.id === "slot-1"
      );
      const slot2Tomorrow = tomorrowSpaces.json.slots.find(
        (s) => s.id === "slot-2"
      );
      const slot3Tomorrow = tomorrowSpaces.json.slots.find(
        (s) => s.id === "slot-3"
      );
      assert.equal(
        slot1Tomorrow.status,
        "Available",
        "Today booking must NOT mark daily slot-1 Booked tomorrow"
      );
      assert.equal(slot1Tomorrow.remainingCapacity, 40);
      assert.equal(
        slot2Tomorrow.status,
        "Booked",
        "Permanently Booked seed slot-2 must remain Booked tomorrow"
      );
      assert.equal(slot2Tomorrow.remainingCapacity, 0);
      assert.equal(
        slot3Tomorrow.status,
        "Available",
        "Today partial booking must NOT mark daily slot-3 Booked tomorrow"
      );
      assert.equal(slot3Tomorrow.remainingCapacity, 40);
    });
  });
});
