"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  ActivityCategory,
  Booking,
  OpenSpace,
  ReservableResource,
  SaasPlan,
  Subscription,
  Transaction,
} from "@/lib/types";
import { formatMoney, toUsd } from "@/lib/plansData";
import { useSignals } from "./SignalContext";
import { TopographicPattern } from "./TopographicPattern";

export interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  mode: "subscription" | "booking";
  plan?: SaasPlan;
  billingCycle?: "monthly" | "annual";
  bookingDraft?: {
    space: OpenSpace;
    resource?: ReservableResource;
    visitDate: string;
    startTime: string;
    endTime: string;
    visitorCount: number;
    activity: ActivityCategory;
    visitorName: string;
    contact?: string;
    passType: "slot" | "day_pass";
    bookingId?: string;
  };
  onSuccess?: (result: {
    booking?: Booking;
    subscription?: Subscription;
    transaction: Transaction;
  }) => void;
}

function validateExpiryNotPast(expiry: string): boolean {
  const m = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  if (year < curYear) return false;
  if (year === curYear && month < curMonth) return false;
  return true;
}

export function CheckoutModal(props: CheckoutModalProps) {
  if (!props.open) return null;
  return <CheckoutModalInner {...props} />;
}

function CheckoutModalInner({
  onClose,
  mode,
  plan,
  billingCycle = "monthly",
  bookingDraft,
  onSuccess,
}: CheckoutModalProps) {
  const {
    user,
    subscriptions,
    plans,
    setAuthUser,
    addBookingFromCheckout,
    refreshAll,
  } = useSignals();

  // Inline Auth Gate state for guest subscription checkout
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authOrg, setAuthOrg] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Payment form state
  const [cardholderName, setCardholderName] = useState(
    () => user?.name || bookingDraft?.visitorName || ""
  );
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [expiry, setExpiry] = useState("12/28");
  const [cvv, setCvv] = useState("424");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    booking?: Booking;
    subscription?: Subscription;
    transaction: Transaction;
  } | null>(null);

  const handleClose = React.useCallback(() => {
    setReceipt(null);
    setError(null);
    setAuthError(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [handleClose]);

  const activeVisitorSub = useMemo(
    () =>
      subscriptions.find(
        (s) => s.audience === "visitor" && s.status === "active"
      ) ?? null,
    [subscriptions]
  );

  const activeVisitorPlan = useMemo(
    () =>
      activeVisitorSub
        ? plans.find((p) => p.id === activeVisitorSub.planId) ?? null
        : null,
    [activeVisitorSub, plans]
  );

  const pricingSummary = useMemo(() => {
    if (mode === "subscription" && plan) {
      const amount =
        billingCycle === "annual" ? plan.annualPriceUsd : plan.monthlyPriceUsd;
      return {
        currency: "USD",
        baseAmount: amount,
        discountAmount: 0,
        finalAmount: amount,
        discountLabel: null as string | null,
        usingDayPassCredit: false,
      };
    }

    if (mode === "booking" && bookingDraft) {
      const sp = bookingDraft.space;
      const currency = sp.pricing?.currency ?? "USD";
      const baseAmount =
        bookingDraft.passType === "day_pass"
          ? sp.pricing?.dayPassPrice || sp.pricing?.baseSlotPrice || 0
          : sp.pricing?.baseSlotPrice || sp.pricing?.dayPassPrice || 0;

      if (
        bookingDraft.passType === "day_pass" &&
        activeVisitorSub &&
        activeVisitorSub.remainingDayPasses > 0
      ) {
        return {
          currency,
          baseAmount,
          discountAmount: baseAmount,
          finalAmount: 0,
          discountLabel: `${activeVisitorPlan?.name ?? "Member"} Day Pass Credit (${activeVisitorSub.remainingDayPasses} left)`,
          usingDayPassCredit: true,
        };
      }

      if (
        activeVisitorPlan &&
        activeVisitorPlan.discountPct > 0 &&
        baseAmount > 0
      ) {
        const discountAmount =
          Math.round(baseAmount * (activeVisitorPlan.discountPct / 100) * 100) /
          100;
        return {
          currency,
          baseAmount,
          discountAmount,
          finalAmount: Math.max(
            0,
            Math.round((baseAmount - discountAmount) * 100) / 100
          ),
          discountLabel: `${activeVisitorPlan.name} (${activeVisitorPlan.discountPct}% off)`,
          usingDayPassCredit: false,
        };
      }

      return {
        currency,
        baseAmount,
        discountAmount: 0,
        finalAmount: baseAmount,
        discountLabel: null,
        usingDayPassCredit: false,
      };
    }

    return {
      currency: "USD",
      baseAmount: 0,
      discountAmount: 0,
      finalAmount: 0,
      discountLabel: null,
      usingDayPassCredit: false,
    };
  }, [
    mode,
    plan,
    billingCycle,
    bookingDraft,
    activeVisitorSub,
    activeVisitorPlan,
  ]);

  const needsAuthGate = mode === "subscription" && !user;

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email: authEmail, password: authPassword }
          : {
              name: authName,
              email: authEmail,
              password: authPassword,
              accountType: plan?.audience === "operator" ? "operator" : "user",
              organizationName:
                plan?.audience === "operator" ? authOrg : undefined,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAuthError(data?.error ?? "Authentication failed.");
        return;
      }
      if (data?.user) {
        setAuthUser(data.user);
        setCardholderName((prev) => prev || data.user.name || "");
      }
    } catch {
      setAuthError("Network error during authentication.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const holder = cardholderName.trim();
    const digits = cardNumber.replace(/\D/g, "");
    if (!holder) {
      setError("Please enter the cardholder name.");
      return;
    }
    if (digits.length < 12 || digits.length > 19) {
      setError("Card number must contain 12 to 19 digits.");
      return;
    }
    if (!validateExpiryNotPast(expiry)) {
      setError("Please enter a valid future expiry date (MM/YY).");
      return;
    }
    if (!/^\d{3,4}$/.test(cvv.trim())) {
      setError("Please enter a valid 3 or 4 digit security code.");
      return;
    }

    setSubmitting(true);
    try {
      const body =
        mode === "subscription" && plan
          ? {
              kind: "subscription",
              planId: plan.id,
              billingCycle,
              cardholderName: holder,
              cardNumber: digits,
              expiry: expiry.trim(),
            }
          : bookingDraft
            ? {
                kind: "booking",
                bookingId: bookingDraft.bookingId,
                spaceId: bookingDraft.space.id,
                resourceId: bookingDraft.resource?.id,
                visitDate: bookingDraft.visitDate,
                startTime: bookingDraft.startTime,
                endTime: bookingDraft.endTime,
                visitorCount: bookingDraft.visitorCount,
                activity: bookingDraft.activity,
                visitorName: bookingDraft.visitorName || holder,
                contact: bookingDraft.contact,
                passType: bookingDraft.passType,
                cardholderName: holder,
                cardNumber: digits,
                expiry: expiry.trim(),
              }
            : null;

      if (!body) {
        setError("Missing checkout details.");
        return;
      }

      const res = await fetch("/api/saas/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Checkout failed. Please check your details.");
        return;
      }

      if (data?.booking) {
        addBookingFromCheckout(data.booking);
      }
      await refreshAll();

      const result = {
        booking: data?.booking as Booking | undefined,
        subscription: data?.subscription as Subscription | undefined,
        transaction: data?.transaction as Transaction,
      };
      setReceipt(result);
      onSuccess?.(result);
    } catch {
      setError("Network error while processing checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CommonGround SaaS Checkout"
      className="fixed inset-0 z-[80] bg-[#111111]/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] shadow-[8px_8px_0px_rgba(17,17,17,0.5)] overflow-hidden my-auto">
        {/* Topographic Crimson/Vermilion Modal Header */}
        <div className="relative bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b-2 border-[var(--cg-ink)] overflow-hidden">
          <TopographicPattern variant="crimson" />
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-y-0 right-0 w-24 bg-[var(--cg-coral)]/25"
            style={{ clipPath: "polygon(35% 0, 100% 0, 100% 100%, 0% 100%)" }}
          />
          <div className="relative z-10 min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--cg-coral)] block">
              CommonGround Commercial Checkout
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.9] mt-0.5 break-words">
              {receipt
                ? "PAYMENT CONFIRMED"
                : mode === "subscription"
                  ? `ACTIVATE ${plan?.name.toUpperCase() ?? "PLAN"}`
                  : "COMPLETE RESERVATION"}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close checkout modal"
            className="relative z-10 p-1.5 bg-[#111111]/55 border border-white/25 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto bg-[var(--cg-surface)]">
          {receipt ? (
            /* ── RECEIPT SCREEN ── */
            <div className="space-y-4">
              <div className="bg-[var(--cg-cream)] border-2 border-[var(--cg-teal)] p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-[var(--cg-teal)] font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    {receipt.booking
                      ? receipt.booking.status === "Pending"
                        ? "Paid Request Submitted (Pending Operator Approval)"
                        : "Reservation Confirmed & Paid"
                      : "Subscription Activated"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[var(--cg-border)]">
                  <div>
                    <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                      Transaction Ref
                    </span>
                    <span className="font-mono font-semibold text-[var(--cg-ink)] break-all">
                      {receipt.transaction.reference}
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                      Payment Method
                    </span>
                    <span className="font-mono font-semibold text-[var(--cg-ink)]">
                      {receipt.transaction.paymentBrand} ••••{" "}
                      {receipt.transaction.last4}
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                      Amount Charged
                    </span>
                    <span className="font-mono font-semibold text-[var(--cg-ink)]">
                      {formatMoney(
                        receipt.transaction.amount,
                        receipt.transaction.currency
                      )}
                    </span>
                  </div>
                  {receipt.booking && (
                    <div>
                      <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                        Booking Ref
                      </span>
                      <span className="font-mono font-semibold text-[var(--cg-ink)]">
                        {receipt.booking.reference}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {receipt.booking ? (
                  <Link
                    href="/visits"
                    onClick={handleClose}
                    className="group flex-1 py-2.5 px-4 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg text-center tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>VIEW IN MY VISITS</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                  </Link>
                ) : (
                  <Link
                    href={
                      plan?.audience === "operator" ? "/operator" : "/explore"
                    }
                    onClick={handleClose}
                    className="group flex-1 py-2.5 px-4 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg text-center tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>
                      {plan?.audience === "operator"
                        ? "OPEN OPERATOR PORTAL"
                        : "EXPLORE SPACES"}
                    </span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 border-[1.5px] border-[var(--cg-ink)] bg-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          ) : needsAuthGate ? (
            /* ── GUEST SIGN-IN GATE FOR SUBSCRIPTIONS ── */
            <div className="space-y-4">
              <div className="bg-[var(--cg-amber)]/20 border-[1.5px] border-[var(--cg-ink)] p-4 space-y-1.5">
                <p className="text-xs font-mono uppercase font-bold text-[var(--cg-ink)]">
                  Account Required for Subscriptions
                </p>
                <p className="text-xs text-[var(--cg-ink)]/85">
                  Sign in or create an account to attach{" "}
                  <strong>{plan?.name}</strong> ({billingCycle}) to your
                  CommonGround profile.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 border-b border-[var(--cg-border)] pb-3 items-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono uppercase cursor-pointer ${
                    authMode === "login"
                      ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                      : "bg-[var(--cg-cream)] border border-[var(--cg-border)]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono uppercase cursor-pointer ${
                    authMode === "register"
                      ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                      : "bg-[var(--cg-cream)] border border-[var(--cg-border)]"
                  }`}
                >
                  Register
                </button>
                <Link
                  href="/profile?redirect=/pricing"
                  onClick={handleClose}
                  className="ml-auto px-3 py-1.5 text-xs font-mono underline text-[var(--cg-crimson)]"
                >
                  Open Profile Auth ↗
                </Link>
              </div>

              <form onSubmit={handleInlineAuth} className="space-y-3">
                {authMode === "register" && (
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm"
                  />
                )}
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 8 characters)"
                  className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm"
                />
                {authMode === "register" && plan?.audience === "operator" && (
                  <input
                    type="text"
                    value={authOrg}
                    onChange={(e) => setAuthOrg(e.target.value)}
                    placeholder="Organization / Park Trust Name (optional)"
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm"
                  />
                )}
                {authError && (
                  <p className="text-xs text-[var(--cg-crimson)] font-medium">
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="group w-full py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <span>
                    {authLoading
                      ? "AUTHENTICATING..."
                      : authMode === "login"
                        ? "SIGN IN & CONTINUE"
                        : "CREATE ACCOUNT & CONTINUE"}
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                </button>
              </form>
            </div>
          ) : (
            /* ── ORDER SUMMARY & PAYMENT FORM ── */
            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              {/* Order Summary Box */}
              <div className="bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] p-4 space-y-2.5">
                {mode === "subscription" && plan && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[var(--cg-muted)]">
                          {plan.audience} Tier · {billingCycle}
                        </span>
                        <h3 className="font-display text-xl text-[var(--cg-ink)]">
                          {plan.name}
                        </h3>
                      </div>
                      <span className="font-mono text-lg font-bold text-[var(--cg-crimson)] shrink-0">
                        {formatMoney(pricingSummary.finalAmount, "USD")}
                        <span className="text-xs font-normal text-[var(--cg-muted)]">
                          /{billingCycle === "annual" ? "yr" : "mo"}
                        </span>
                      </span>
                    </div>
                    <p className="font-editorial italic text-sm text-[var(--cg-muted)]">
                      {plan.tagline}
                    </p>
                  </>
                )}

                {mode === "booking" && bookingDraft && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-[var(--cg-muted)]">
                          {bookingDraft.passType === "day_pass"
                            ? "Day Pass"
                            : "Timed Slot Reservation"}
                        </span>
                        <h3 className="font-display text-xl text-[var(--cg-ink)] break-words">
                          {bookingDraft.space.name}
                        </h3>
                        <p className="text-xs text-[var(--cg-muted)] font-mono">
                          {bookingDraft.visitDate} · {bookingDraft.startTime}–
                          {bookingDraft.endTime} · {bookingDraft.visitorCount}{" "}
                          {bookingDraft.visitorCount === 1
                            ? "visitor"
                            : "visitors"}
                          {bookingDraft.resource
                            ? ` · ${bookingDraft.resource.name}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--cg-border)] space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--cg-muted)]">Base Price</span>
                        <span className="font-mono">
                          {formatMoney(
                            pricingSummary.baseAmount,
                            pricingSummary.currency
                          )}
                        </span>
                      </div>
                      {pricingSummary.discountAmount > 0 && (
                        <div className="flex justify-between text-[var(--cg-teal)] font-medium gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            {pricingSummary.discountLabel}
                          </span>
                          <span className="font-mono shrink-0">
                            -
                            {formatMoney(
                              pricingSummary.discountAmount,
                              pricingSummary.currency
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-sm pt-1 border-t border-[var(--cg-border)]">
                        <span>Total Due</span>
                        <span className="font-mono text-[var(--cg-crimson)]">
                          {formatMoney(
                            pricingSummary.finalAmount,
                            pricingSummary.currency
                          )}
                          {pricingSummary.currency !== "USD" && (
                            <span className="text-[11px] font-normal text-[var(--cg-muted)] ml-1.5">
                              (≈$
                              {toUsd(
                                pricingSummary.finalAmount,
                                pricingSummary.currency
                              ).toFixed(2)}{" "}
                              USD)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Payment Fields */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase font-semibold text-[var(--cg-ink)]">
                    <CreditCard className="w-3.5 h-3.5 text-[var(--cg-crimson)]" />
                    Card Details (Simulated Gateway)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCardholderName(
                        user?.name || bookingDraft?.visitorName || "Demo Visitor"
                      );
                      setCardNumber("4242 4242 4242 4242");
                      setExpiry("12/28");
                      setCvv("424");
                    }}
                    className="text-[11px] font-mono uppercase underline text-[var(--cg-teal)] hover:text-[var(--cg-crimson)] cursor-pointer"
                  >
                    Use Test Visa
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                    Cardholder Name
                  </label>
                  <input
                    type="text"
                    required
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    placeholder="Full name on card"
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                    Card Number
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4242 4242 4242 4242"
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                      Expiry (MM/YY)
                    </label>
                    <input
                      type="text"
                      required
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      placeholder="12/28"
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                      Security Code (CVV)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      maxLength={4}
                      value={cvv}
                      onChange={(e) => setCvv(e.target.value)}
                      placeholder="424"
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[var(--cg-muted)]">
                <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--cg-teal)]" />
                <span>
                  Only brand &amp; last 4 digits are recorded on your receipt.
                  Server calculates final discounts &amp; platform fees.
                </span>
              </div>

              {error && (
                <p
                  role="alert"
                  className="p-3 bg-[var(--cg-crimson)]/10 border border-[var(--cg-crimson)] text-xs text-[var(--cg-crimson)] font-medium"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="group w-full py-3 bg-[var(--cg-coral)] text-[var(--cg-ink)] border-[1.5px] border-[var(--cg-ink)] font-display text-xl tracking-wide hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>
                  {submitting
                    ? "PROCESSING PAYMENT..."
                    : pricingSummary.finalAmount === 0
                      ? "CONFIRM & ACTIVATE"
                      : `PAY ${formatMoney(
                          pricingSummary.finalAmount,
                          pricingSummary.currency
                        )}`}
                </span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
