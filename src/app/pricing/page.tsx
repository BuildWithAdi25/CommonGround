"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  XCircle,
} from "lucide-react";
import { SAAS_PLANS, formatMoney } from "@/lib/plansData";
import { SaasPlan, Subscription } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { CheckoutModal } from "@/components/CheckoutModal";
import { TopographicPattern } from "@/components/TopographicPattern";

const INR_PRICE_MAP: Record<string, { monthly: number; annual: number }> = {
  "visitor-free": { monthly: 0, annual: 0 },
  "visitor-plus": { monthly: 199, annual: 1910 },
  "visitor-pro": { monthly: 499, annual: 4790 },
  "operator-starter": { monthly: 0, annual: 0 },
  "operator-growth": { monthly: 1499, annual: 14390 },
  "operator-enterprise": { monthly: 3999, annual: 38390 },
};

function PricingInner() {
  const searchParams = useSearchParams();
  const initialAudience =
    searchParams.get("audience") === "visitor" ? "visitor" : "operator";

  const { user, plans, subscriptions, refreshAll } = useSignals();
  const [audience, setAudience] = useState<"visitor" | "operator">(
    initialAudience
  );
  const [currency, setCurrency] = useState<"USD" | "INR">("USD");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );

  const formatPlanPrice = (plan: SaasPlan) => {
    if (currency === "INR") {
      const inr = INR_PRICE_MAP[plan.id];
      const val = inr
        ? billingCycle === "monthly"
          ? inr.monthly
          : inr.annual
        : Math.round(
            (billingCycle === "monthly"
              ? plan.monthlyPriceUsd
              : plan.annualPriceUsd) * 80
          );
      return formatMoney(val, "INR");
    }
    const usd =
      billingCycle === "monthly" ? plan.monthlyPriceUsd : plan.annualPriceUsd;
    return formatMoney(usd, "USD");
  };

  const [checkoutPlan, setCheckoutPlan] = useState<SaasPlan | null>(null);
  const [guestPromptPlan, setGuestPromptPlan] = useState<SaasPlan | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const availablePlans = plans.length > 0 ? plans : SAAS_PLANS;
  const visiblePlans = availablePlans.filter((p) => p.audience === audience);

  const activeSubscriptions = subscriptions.filter(
    (s) => s.status === "active"
  );

  const activeForAudience = (aud: "visitor" | "operator"): Subscription | undefined =>
    activeSubscriptions.find((s) => s.audience === aud);

  const handleSelectPlan = (plan: SaasPlan) => {
    setActionError(null);
    setActionMessage(null);
    if (!user) {
      setGuestPromptPlan(plan);
      return;
    }
    setCheckoutPlan(plan);
  };

  const handleCancelSubscription = async (sub: Subscription) => {
    setCancellingId(sub.id);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch("/api/saas/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          subscriptionId: sub.id,
          id: sub.id,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || "Unable to cancel subscription.");
        return;
      }
      await refreshAll();
      setActionMessage("Subscription cancelled. Existing benefits end at renewal.");
    } catch {
      setActionError("Network error while cancelling subscription.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Crimson Hero */}
      <section className="relative overflow-hidden bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-14 sm:py-18 border-b-2 border-[var(--cg-ink)]">
        <TopographicPattern variant="crimson" />

        {/* Right Diagonal Vermilion Wedge */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 right-0 w-[26%] bg-[var(--cg-coral)] overflow-hidden pointer-events-none"
          style={{ clipPath: "polygon(35% 0, 100% 0, 100% 100%, 0% 100%)" }}
        >
          <TopographicPattern variant="vermilion" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-4 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[var(--cg-coral)]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Visitor Passes &amp; Operator SaaS Tiers
            </div>
            <h1 className="font-display text-[clamp(2.8rem,7vw,6.2rem)] leading-[0.86] break-words min-w-0">
              PLANS &amp; PASSES
            </h1>
            <p className="font-editorial italic text-xl sm:text-2xl text-[var(--cg-cream)]/90 max-w-2xl leading-snug">
              Save on timed-entry reservations and day passes across 36+ open
              spaces, or host and monetize public venues with live capacity
              controls.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="group inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--cg-cream)]/50 bg-black/25 text-xs font-mono uppercase tracking-wider text-[var(--cg-cream)] hover:bg-[var(--cg-cream)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <span>Browse Spaces</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              href="/operator"
              className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] border border-white/25 font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <span>OPERATOR PORTAL</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <span className="hidden sm:block pl-2 text-[11px] font-mono uppercase tracking-[0.2em] [writing-mode:vertical-rl] text-[var(--cg-cream)] md:text-[var(--cg-ink)] font-semibold">
              SAAS · PASSES
            </span>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-8">
        {/* Active Subscriptions Banner */}
        {user && activeSubscriptions.length > 0 && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[var(--cg-ink)]/15 pb-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--cg-teal)] font-semibold">
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                Active Memberships for {user.name}
              </div>
              <span className="text-xs font-mono text-[var(--cg-muted)]">
                {user.email}
              </span>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {activeSubscriptions.map((sub) => {
                const planMeta = availablePlans.find((p) => p.id === sub.planId);
                const renewDate = new Date(sub.renewsAt).toLocaleDateString(
                  "en-US",
                  { day: "numeric", month: "short", year: "numeric" }
                );
                return (
                  <div
                    key={sub.id}
                    className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-xl text-[var(--cg-ink)]">
                          {planMeta?.name || sub.planId}
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-mono uppercase bg-[#2D6A4F]/15 text-[#2D6A4F] border border-[#2D6A4F]/30">
                          Active · {sub.billingCycle}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--cg-muted)] flex flex-wrap gap-3">
                        {sub.audience === "visitor" && (
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--cg-ink)]">
                            <Ticket className="w-3.5 h-3.5 text-[var(--cg-crimson)]" />
                            {sub.remainingDayPasses} day pass
                            {sub.remainingDayPasses === 1 ? "" : "es"} remaining
                          </span>
                        )}
                        <span>Renews {renewDate}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={cancellingId === sub.id}
                      onClick={() => handleCancelSubscription(sub)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--cg-crimson)] text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)] hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {cancellingId === sub.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      Cancel Plan
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {actionMessage && (
          <div className="bg-[var(--cg-surface)] border-2 border-[#2D6A4F] px-4 py-3 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {actionError && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)]">
            {actionError}
          </div>
        )}

        {/* Guest Sign-In Gate Prompt */}
        {guestPromptPlan && !user && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
                Account Required for Subscriptions
              </div>
              <h2 className="font-display text-2xl text-[var(--cg-ink)]">
                SIGN IN TO SUBSCRIBE TO {guestPromptPlan.name}
              </h2>
              <p className="text-sm text-[var(--cg-muted)]">
                Sign in or create a free CommonGround account so your passes,
                member discounts, and renewals stay linked across sessions.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/profile?redirect=/pricing"
                className="px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-base tracking-wide hover:bg-[var(--cg-crimson-deep)]"
              >
                SIGN IN / REGISTER
              </Link>
              <button
                type="button"
                onClick={() => {
                  const target = guestPromptPlan;
                  setGuestPromptPlan(null);
                  setCheckoutPlan(target);
                }}
                className="px-4 py-2.5 border border-[var(--cg-ink)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] cursor-pointer"
              >
                Open Checkout Gate
              </button>
              <button
                type="button"
                onClick={() => setGuestPromptPlan(null)}
                className="px-3 py-2.5 text-xs font-mono uppercase text-[var(--cg-muted)] hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Audience, Currency & Billing Toggles */}
        <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex border-2 border-[var(--cg-ink)] bg-[var(--cg-cream)] p-0.5">
            <button
              type="button"
              onClick={() => setAudience("visitor")}
              className={`px-4 py-2 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                audience === "visitor"
                  ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                  : "text-[var(--cg-ink)] hover:bg-[var(--cg-surface)]"
              }`}
            >
              Visitor Passes
            </button>
            <button
              type="button"
              onClick={() => setAudience("operator")}
              className={`px-4 py-2 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                audience === "operator"
                  ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                  : "text-[var(--cg-ink)] hover:bg-[var(--cg-surface)]"
              }`}
            >
              Operator / Host Tiers
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex border border-[var(--cg-ink)]/30 bg-[var(--cg-cream)] p-0.5">
              <button
                type="button"
                onClick={() => setCurrency("USD")}
                className={`px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  currency === "USD"
                    ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                    : "text-[var(--cg-ink)]"
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => setCurrency("INR")}
                className={`px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  currency === "INR"
                    ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                    : "text-[var(--cg-ink)]"
                }`}
              >
                INR (₹)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs font-mono uppercase text-[var(--cg-muted)]">
                Billing:
              </span>
              <div className="inline-flex border border-[var(--cg-ink)]/30 bg-[var(--cg-cream)] p-0.5">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                    billingCycle === "monthly"
                      ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
                      : "text-[var(--cg-ink)]"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("annual")}
                  className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                    billingCycle === "annual"
                      ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
                      : "text-[var(--cg-ink)]"
                  }`}
                >
                  Annual (Save ~20%)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid md:grid-cols-3 gap-6 items-stretch">
          {visiblePlans.map((plan) => {
            const currentSub = activeForAudience(plan.audience);
            const isCurrent = currentSub?.planId === plan.id;
            const isFreeTier = plan.monthlyPriceUsd === 0;
            const displayPrice = formatPlanPrice(plan);

            return (
              <article
                key={plan.id}
                className={`group flex flex-col justify-between p-6 bg-[var(--cg-surface)] transition-colors ${
                  plan.highlighted
                    ? "border-2 border-[var(--cg-crimson)] shadow-sm"
                    : "border-2 border-[var(--cg-ink)] hover:border-[var(--cg-crimson)]"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--cg-muted)]">
                      {plan.audience === "visitor" ? "Visitor Pass" : "Host SaaS"}
                    </span>
                    {plan.highlighted && (
                      <span className="px-2 py-0.5 text-[11px] font-mono uppercase bg-[var(--cg-coral)] text-[var(--cg-ink)] font-semibold">
                        Popular
                      </span>
                    )}
                    {isCurrent && (
                      <span className="px-2 py-0.5 text-[11px] font-mono uppercase bg-[#2D6A4F] text-[var(--cg-cream)]">
                        Current Plan
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)]">
                      {plan.name}
                    </h2>
                    <p className="font-editorial italic text-base text-[var(--cg-muted)] mt-1 leading-snug">
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="py-4 border-y border-[var(--cg-ink)]/15">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-5xl text-[var(--cg-ink)]">
                        {displayPrice}
                      </span>
                      <span className="text-xs font-mono uppercase text-[var(--cg-muted)]">
                        {isFreeTier
                          ? "/ Free Forever"
                          : billingCycle === "annual"
                            ? "/ Year"
                            : "/ Month"}
                      </span>
                    </div>
                    {!isFreeTier && billingCycle === "annual" && (
                      <p className="text-xs font-mono text-[var(--cg-teal)] mt-1">
                        Equivalent to ${(plan.annualPriceUsd / 12).toFixed(2)}/mo USD
                      </p>
                    )}
                  </div>

                  {/* Key Metrics */}
                  {plan.audience === "visitor" ? (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/15 p-2.5">
                        <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                          Slot Discount
                        </span>
                        <span className="font-semibold text-[var(--cg-ink)]">
                          {plan.discountPct}% Off
                        </span>
                      </div>
                      <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/15 p-2.5">
                        <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                          Day Passes
                        </span>
                        <span className="font-semibold text-[var(--cg-ink)]">
                          {plan.includedDayPasses} / cycle
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/15 p-2.5">
                        <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                          Max Listings
                        </span>
                        <span className="font-semibold text-[var(--cg-ink)]">
                          {plan.maxListings >= 9999
                            ? "Unlimited"
                            : `Up to ${plan.maxListings}`}
                        </span>
                      </div>
                      <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/15 p-2.5">
                        <span className="block font-mono uppercase text-[10px] text-[var(--cg-muted)]">
                          Platform Fee
                        </span>
                        <span className="font-semibold text-[var(--cg-ink)]">
                          {plan.platformFeePct}%
                        </span>
                      </div>
                    </div>
                  )}

                  <ul className="space-y-2.5 pt-1">
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-sm text-[var(--cg-ink)]"
                      >
                        <Check
                          className="w-4 h-4 text-[var(--cg-crimson)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-[var(--cg-ink)]/15">
                  {isFreeTier ? (
                    plan.audience === "operator" ? (
                      <Link
                        href="/operator"
                        className="group/btn w-full inline-flex items-center justify-center gap-2 py-3 border-2 border-[var(--cg-ink)] bg-[var(--cg-cream)] text-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors"
                      >
                        <span>OPEN OPERATOR PORTAL</span>
                        <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </Link>
                    ) : (
                      <Link
                        href="/explore"
                        className="group/btn w-full inline-flex items-center justify-center gap-2 py-3 border-2 border-[var(--cg-ink)] bg-[var(--cg-cream)] text-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors"
                      >
                        <span>EXPLORE FREE SPACES</span>
                        <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </Link>
                    )
                  ) : isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 bg-[#2D6A4F]/15 border-2 border-[#2D6A4F] text-[#2D6A4F] font-display text-lg tracking-wide cursor-default"
                    >
                      CURRENT ACTIVE PLAN
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectPlan(plan)}
                      className={`group/btn w-full inline-flex items-center justify-center gap-2 py-3 font-display text-lg tracking-wide transition-colors cursor-pointer ${
                        plan.highlighted
                          ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)]"
                          : "bg-[var(--cg-ink)] text-[var(--cg-cream)] hover:bg-[var(--cg-crimson)]"
                      }`}
                    >
                      <CreditCard className="w-4 h-4" aria-hidden="true" />
                      <span>SUBSCRIBE TO {plan.name.toUpperCase()}</span>
                      <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Operator Note */}
        <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="w-5 h-5 text-[var(--cg-teal)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="text-sm text-[var(--cg-muted)]">
              <strong className="text-[var(--cg-ink)]">
                Commercial Demo Checkout:
              </strong>{" "}
              Subscriptions and day passes calculate real discounts, fee splits,
              and remaining pass balances on the server without charging real
              bank accounts.
            </div>
          </div>
          <Link
            href="/profile"
            className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)] underline underline-offset-4 hover:text-[var(--cg-coral)]"
          >
            Manage Account &amp; Subscriptions
          </Link>
        </div>
      </div>

      {checkoutPlan && (
        <CheckoutModal
          open={Boolean(checkoutPlan)}
          onClose={() => setCheckoutPlan(null)}
          mode="subscription"
          plan={checkoutPlan}
          billingCycle={billingCycle}
          onSuccess={async (res) => {
            setCheckoutPlan(null);
            await refreshAll();
            setActionMessage(
              res.subscription
                ? `Subscribed to ${checkoutPlan.name} (${res.subscription.billingCycle}). ${res.subscription.remainingDayPasses} day passes ready.`
                : `Subscription activated for ${checkoutPlan.name}.`
            );
          }}
        />
      )}
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cg-cream)] p-10 text-center font-mono text-xs uppercase tracking-widest text-[var(--cg-muted)]">
          Loading Plans &amp; Passes...
        </div>
      }
    >
      <PricingInner />
    </Suspense>
  );
}
