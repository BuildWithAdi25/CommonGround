import crypto from "crypto";
import { NextResponse } from "next/server";
import { getPlanById, toUsd } from "@/lib/plansData";
import { getSessionUser } from "@/lib/server/auth";
import { withSecurityHeaders } from "@/lib/server/cors";
import { mutateDb } from "@/lib/server/db";
import { liveBus } from "@/lib/server/liveBus";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";
import {
  getLocalTodayDateStr,
  isValidDateStr,
  isValidTimeStr,
  sanitizeEnum,
  sanitizeString,
} from "@/lib/server/sanitize";
import {
  ACTIVITY_CATEGORIES,
  Booking,
  Subscription,
  Transaction,
} from "@/lib/types";

class RouteError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function parsePaymentCard(body: Record<string, unknown>): {
  provided: boolean;
  cardholderName: string;
  brand: "Visa" | "Mastercard" | "Card";
  last4: string;
  valid: boolean;
  error?: string;
} {
  const cardholderName = sanitizeString(body?.cardholderName, 80);
  const rawNumber =
    typeof body?.cardNumber === "string"
      ? body.cardNumber.replace(/[\s-]/g, "")
      : "";
  const rawExpiry = sanitizeString(body?.expiry, 7);

  const provided = Boolean(cardholderName || rawNumber || rawExpiry);
  if (!provided) {
    return {
      provided: false,
      cardholderName: "",
      brand: "Card",
      last4: "0000",
      valid: false,
      error: "Cardholder name, card number, and expiry are required.",
    };
  }

  if (!cardholderName) {
    return {
      provided: true,
      cardholderName: "",
      brand: "Card",
      last4: "0000",
      valid: false,
      error: "Cardholder name is required.",
    };
  }

  if (!/^\d{12,19}$/.test(rawNumber)) {
    return {
      provided: true,
      cardholderName,
      brand: "Card",
      last4: "0000",
      valid: false,
      error: "Card number must be 12 to 19 digits.",
    };
  }

  const expiryMatch = /^(\d{2})\/(\d{2}|\d{4})$/.exec(rawExpiry);
  if (!expiryMatch) {
    return {
      provided: true,
      cardholderName,
      brand: "Card",
      last4: rawNumber.slice(-4),
      valid: false,
      error: "Card expiry must be in MM/YY format.",
    };
  }

  const expMonth = Number(expiryMatch[1]);
  const expYearRaw = Number(expiryMatch[2]);
  const expYear = expiryMatch[2].length === 2 ? 2000 + expYearRaw : expYearRaw;
  if (expMonth < 1 || expMonth > 12) {
    return {
      provided: true,
      cardholderName,
      brand: "Card",
      last4: rawNumber.slice(-4),
      valid: false,
      error: "Invalid card expiry month.",
    };
  }

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  if (expYear < curYear || (expYear === curYear && expMonth < curMonth)) {
    return {
      provided: true,
      cardholderName,
      brand: "Card",
      last4: rawNumber.slice(-4),
      valid: false,
      error: "Card is expired.",
    };
  }

  const brand: "Visa" | "Mastercard" | "Card" = rawNumber.startsWith("4")
    ? "Visa"
    : /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(rawNumber)
    ? "Mastercard"
    : "Card";

  return {
    provided: true,
    cardholderName,
    brand,
    last4: rawNumber.slice(-4),
    valid: true,
  };
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ip = getClientIp(req);
  const rl = checkRateLimit(`checkout:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Too many checkout requests. Please wait a moment." },
        { status: 429 }
      ),
      origin
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const kind = sanitizeString(body?.kind, 20);
    if (kind !== "subscription" && kind !== "booking") {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Checkout kind must be 'subscription' or 'booking'." },
          { status: 400 }
        ),
        origin
      );
    }

    const session = await getSessionUser();
    const card = parsePaymentCard(body);

    if (kind === "subscription") {
      if (!session) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "Authentication required to purchase a subscription." },
            { status: 401 }
          ),
          origin
        );
      }

      const planId = sanitizeString(body?.planId, 60);
      const billingCycle =
        body?.billingCycle === "annual"
          ? "annual"
          : body?.billingCycle === "monthly"
          ? "monthly"
          : null;

      const plan = getPlanById(planId);
      if (!plan || !billingCycle) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "Valid planId and billingCycle ('monthly' | 'annual') are required." },
            { status: 400 }
          ),
          origin
        );
      }

      const priceUsd =
        billingCycle === "annual" ? plan.annualPriceUsd : plan.monthlyPriceUsd;

      if ((priceUsd > 0 || card.provided) && !card.valid) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: card.error || "Invalid payment details." },
            { status: 400 }
          ),
          origin
        );
      }

      const result = await mutateDb((db) => {
        const now = new Date();
        const nowIso = now.toISOString();

        for (let i = 0; i < db.subscriptions.length; i++) {
          const existing = db.subscriptions[i];
          if (
            existing.userId === session.userId &&
            existing.audience === plan.audience &&
            existing.status === "active"
          ) {
            db.subscriptions[i] = {
              ...existing,
              status: "cancelled",
              cancelledAt: nowIso,
            };
          }
        }

        const renewsDate = new Date(now);
        if (billingCycle === "annual") {
          renewsDate.setFullYear(renewsDate.getFullYear() + 1);
        } else {
          renewsDate.setMonth(renewsDate.getMonth() + 1);
        }

        const subscription: Subscription = {
          id: `sub-${crypto.randomUUID()}`,
          userId: session.userId,
          userEmail: session.email,
          planId: plan.id,
          audience: plan.audience,
          billingCycle,
          status: "active",
          priceUsd,
          remainingDayPasses: plan.includedDayPasses,
          startedAt: nowIso,
          renewsAt: renewsDate.toISOString(),
        };

        const transaction: Transaction = {
          id: `tx-${crypto.randomUUID()}`,
          reference: `TX-${Math.random()
            .toString(36)
            .substring(2, 8)
            .toUpperCase()}`,
          userId: session.userId,
          userEmail: session.email,
          kind: "subscription",
          subscriptionId: subscription.id,
          amount: priceUsd,
          platformFee: 0,
          netOperatorAmount: 0,
          currency: "USD",
          amountUsd: priceUsd,
          platformFeeUsd: 0,
          netOperatorAmountUsd: 0,
          paymentBrand: card.valid ? card.brand : "Free Tier",
          last4: card.valid ? card.last4 : "0000",
          status: "succeeded",
          createdAt: nowIso,
        };

        db.subscriptions.unshift(subscription);
        db.transactions.unshift(transaction);

        return { subscription, transaction };
      });

      liveBus.publish("transaction:created", {
        id: result.transaction.id,
        kind: result.transaction.kind,
        spaceId: result.transaction.spaceId,
        currency: result.transaction.currency,
        amountUsd: result.transaction.amountUsd,
        status: result.transaction.status,
        createdAt: result.transaction.createdAt,
      });

      return withSecurityHeaders(
        NextResponse.json(result, { status: 201 }),
        origin
      );
    }

    // Mode B: Booking Checkout
    const bookingIdParam = sanitizeString(body?.bookingId, 80);

    const result = await mutateDb((db) => {
      const nowIso = new Date().toISOString();
      let targetIdx = -1;
      let space = null;
      let isNewBooking = false;

      if (bookingIdParam) {
        targetIdx = db.bookings.findIndex((b) => b.id === bookingIdParam);
        if (targetIdx === -1) {
          throw new RouteError(404, "Booking not found.");
        }
        const existing = db.bookings[targetIdx];
        if (existing.userId) {
          if (!session) {
            throw new RouteError(401, "Authentication required.");
          }
          if (
            existing.userId !== session.userId &&
            session.role !== "admin"
          ) {
            throw new RouteError(403, "Forbidden: you do not own this booking.");
          }
        }
        if (
          existing.paymentStatus === "paid" ||
          existing.status === "Cancelled" ||
          existing.status === "Rejected"
        ) {
          throw new RouteError(
            409,
            "This booking is already paid, cancelled, or rejected."
          );
        }
        space = db.spaces.find((s) => s.id === existing.spaceId) ?? null;
        if (!space) {
          throw new RouteError(404, "Space not found.");
        }
      } else {
        isNewBooking = true;
        const spaceId = sanitizeString(body?.spaceId, 80);
        const resourceId = sanitizeString(body?.resourceId, 80) || undefined;
        const visitDate = sanitizeString(body?.visitDate, 10);
        const startTime = sanitizeString(body?.startTime, 5);
        const endTime = sanitizeString(body?.endTime, 5);
        const visitorCount = Number(body?.visitorCount ?? 1);
        const activity = sanitizeEnum(
          body?.activity,
          ACTIVITY_CATEGORIES,
          "Walking"
        );
        const visitorName =
          sanitizeString(body?.visitorName, 80) ||
          session?.name ||
          "Guest Visitor";
        const contact = sanitizeString(body?.contact, 120) || undefined;

        if (
          !spaceId ||
          !isValidDateStr(visitDate) ||
          !isValidTimeStr(startTime) ||
          !isValidTimeStr(endTime)
        ) {
          throw new RouteError(400, "Invalid booking date, time, or space.");
        }
        if (visitDate < getLocalTodayDateStr()) {
          throw new RouteError(400, "Visit date cannot be in the past.");
        }
        if (endTime <= startTime) {
          throw new RouteError(400, "End time must be later than start time.");
        }
        if (!Number.isInteger(visitorCount) || visitorCount < 1) {
          throw new RouteError(
            400,
            "Visitor count must be a positive whole number."
          );
        }

        space = db.spaces.find((s) => s.id === spaceId) ?? null;
        if (!space) {
          throw new RouteError(404, "Space not found.");
        }
        if (space.listingStatus === "paused") {
          throw new RouteError(409, "Space is currently paused by operator.");
        }
        if (space.accessType === "Request Based" && !contact) {
          throw new RouteError(
            400,
            "Contact details are required for request-based bookings."
          );
        }

        const resource = resourceId
          ? db.resources.find(
              (r) => r.id === resourceId && r.spaceId === space!.id
            )
          : undefined;
        if (resourceId && !resource) {
          throw new RouteError(
            404,
            "Selected resource was not found for this space."
          );
        }
        if (resource && !resource.isActive) {
          throw new RouteError(409, "Selected resource is currently inactive.");
        }

        const maxCap = resource ? resource.capacity : space.capacity;
        if (visitorCount > maxCap) {
          throw new RouteError(
            400,
            `Visitor count exceeds maximum capacity (${maxCap}).`
          );
        }

        if (resourceId) {
          const blockedSlot = db.slots.find(
            (sl) =>
              sl.resourceId === resourceId &&
              (sl.date === "daily" || sl.date === visitDate) &&
              sl.status !== "Available" &&
              !(endTime <= sl.startTime || startTime >= sl.endTime)
          );
          if (blockedSlot) {
            throw new RouteError(
              409,
              "This time slot is marked booked or unavailable."
            );
          }

          const conflict = db.bookings.some(
            (b) =>
              b.resourceId === resourceId &&
              b.visitDate === visitDate &&
              b.status !== "Cancelled" &&
              b.status !== "Rejected" &&
              !(endTime <= b.startTime || startTime >= b.endTime)
          );
          if (conflict) {
            throw new RouteError(
              409,
              "This time range overlaps with an existing reservation."
            );
          }
        }

        const passTypeInput = sanitizeString(body?.passType, 20);
        const passType: "slot" | "day_pass" =
          passTypeInput === "day_pass" ? "day_pass" : "slot";

        const draft: Booking = {
          id: `bk-${crypto.randomUUID()}`,
          reference: `CG-${Math.random()
            .toString(36)
            .substring(2, 7)
            .toUpperCase()}`,
          spaceId: space.id,
          ...(resourceId ? { resourceId } : {}),
          visitDate,
          startTime,
          endTime,
          visitorCount,
          activity,
          visitorDetails: {
            name: visitorName,
            ...(contact ? { contact } : {}),
          },
          status:
            space.accessType === "Request Based" ? "Pending" : "Confirmed",
          accessType: space.accessType,
          ...(session ? { userId: session.userId } : {}),
          passType,
          paymentStatus: "pending_payment",
          currency: space.pricing.currency,
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        db.bookings.unshift(draft);
        targetIdx = 0;
      }

      const targetBooking = db.bookings[targetIdx];
      const passType: "slot" | "day_pass" =
        body?.passType === "day_pass" || targetBooking.passType === "day_pass"
          ? "day_pass"
          : "slot";

      const currency = space.pricing.currency || "USD";
      const basePrice =
        passType === "day_pass"
          ? space.pricing.dayPassPrice > 0
            ? space.pricing.dayPassPrice
            : space.pricing.baseSlotPrice
          : space.pricing.baseSlotPrice > 0
          ? space.pricing.baseSlotPrice
          : space.pricing.dayPassPrice;

      let discountApplied = 0;
      let finalAmount = space.pricing.isFreeEntry ? 0 : Math.max(0, basePrice);
      let redeemedDayPass = false;

      if (session && finalAmount > 0) {
        const subIdx = db.subscriptions.findIndex(
          (s) =>
            s.userId === session.userId &&
            s.audience === "visitor" &&
            s.status === "active"
        );
        if (subIdx !== -1) {
          const visitorSub = db.subscriptions[subIdx];
          const visitorPlan = getPlanById(visitorSub.planId);
          if (
            passType === "day_pass" &&
            visitorSub.remainingDayPasses > 0
          ) {
            db.subscriptions[subIdx] = {
              ...visitorSub,
              remainingDayPasses: visitorSub.remainingDayPasses - 1,
            };
            discountApplied = basePrice;
            finalAmount = 0;
            redeemedDayPass = true;
          } else if (visitorPlan && visitorPlan.discountPct > 0) {
            discountApplied = round2(
              basePrice * (visitorPlan.discountPct / 100)
            );
            finalAmount = Math.max(0, round2(basePrice - discountApplied));
          }
        }
      }

      if ((finalAmount > 0 || card.provided) && !card.valid) {
        throw new RouteError(
          400,
          card.error || "Invalid payment card details."
        );
      }

      const opSub = space.ownerUserId
        ? db.subscriptions.find(
            (s) =>
              s.userId === space!.ownerUserId &&
              s.audience === "operator" &&
              s.status === "active"
          )
        : undefined;
      const opPlan = opSub ? getPlanById(opSub.planId) : undefined;
      const feePct = opPlan ? opPlan.platformFeePct : 8;
      const platformFee = round2(finalAmount * (feePct / 100));
      const netOperatorAmount = Math.max(
        0,
        round2(finalAmount - platformFee)
      );

      const amountUsd = toUsd(finalAmount, currency);
      const platformFeeUsd = toUsd(platformFee, currency);
      const netOperatorAmountUsd = toUsd(netOperatorAmount, currency);

      const transaction: Transaction = {
        id: `tx-${crypto.randomUUID()}`,
        reference: `TX-${Math.random()
          .toString(36)
          .substring(2, 8)
          .toUpperCase()}`,
        ...(session ? { userId: session.userId, userEmail: session.email } : {}),
        kind: "booking",
        bookingId: targetBooking.id,
        spaceId: space.id,
        ...(space.ownerUserId ? { ownerUserId: space.ownerUserId } : {}),
        amount: finalAmount,
        platformFee,
        netOperatorAmount,
        currency,
        amountUsd,
        platformFeeUsd,
        netOperatorAmountUsd,
        paymentBrand: card.valid
          ? card.brand
          : redeemedDayPass
          ? "Day Pass"
          : "Free Entry",
        last4: card.valid ? card.last4 : redeemedDayPass ? "PASS" : "0000",
        status: "succeeded",
        createdAt: nowIso,
      };

      const updatedBooking: Booking = {
        ...targetBooking,
        passType,
        paymentStatus: "paid",
        status:
          space.accessType === "Request Based" ? "Pending" : "Confirmed",
        amountPaid: finalAmount,
        currency,
        discountApplied,
        transactionId: transaction.id,
        isDemo: false,
        updatedAt: nowIso,
      };

      db.bookings[targetIdx] = updatedBooking;
      db.transactions.unshift(transaction);

      return {
        booking: updatedBooking,
        transaction,
        isNewBooking,
      };
    });

    liveBus.publish(
      result.isNewBooking ? "booking:created" : "booking:updated",
      {
        id: result.booking.id,
        spaceId: result.booking.spaceId,
        resourceId: result.booking.resourceId,
        visitDate: result.booking.visitDate,
        startTime: result.booking.startTime,
        endTime: result.booking.endTime,
        visitorCount: result.booking.visitorCount,
        status: result.booking.status,
        accessType: result.booking.accessType,
        paymentStatus: result.booking.paymentStatus,
      }
    );

    liveBus.publish("transaction:created", {
      id: result.transaction.id,
      kind: result.transaction.kind,
      spaceId: result.transaction.spaceId,
      currency: result.transaction.currency,
      amountUsd: result.transaction.amountUsd,
      status: result.transaction.status,
      createdAt: result.transaction.createdAt,
    });

    return withSecurityHeaders(
      NextResponse.json(
        { booking: result.booking, transaction: result.transaction },
        { status: 201 }
      ),
      origin
    );
  } catch (err) {
    if (err instanceof RouteError) {
      return withSecurityHeaders(
        NextResponse.json({ error: err.message }, { status: err.status }),
        origin
      );
    }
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
