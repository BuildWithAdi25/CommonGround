"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Lock,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trees,
  Users,
  XCircle,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { TopographicPattern } from "@/components/TopographicPattern";
import { formatMoney } from "@/lib/plansData";
import {
  Booking,
  CommunitySignal,
  SignalStatus,
  Transaction,
} from "@/lib/types";

interface AdminOverviewData {
  stats: {
    spaces: number;
    bookings: number;
    signals: number;
    users: number;
    operators: number;
    activeSubscriptions: number;
    grossVolumeUsd: number;
  };
  pendingBookings: Booking[];
  recentTransactions: Transaction[];
  recentSignals: CommunitySignal[];
}

export default function AdminConsolePage() {
  const { user, spaces, updateSignalLocal, refreshAll } = useSignals();

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      setHttpStatus(res.status);
      const body = (await res.json().catch(() => ({}))) as AdminOverviewData & {
        error?: string;
      };
      if (!res.ok) {
        setData(null);
        setErrorMsg(body.error || "Unable to load admin overview.");
        return;
      }
      setData(body);
    } catch {
      setHttpStatus(500);
      setErrorMsg("Network error loading admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as AdminOverviewData & {
          error?: string;
        };
        if (cancelled) return;
        setHttpStatus(res.status);
        if (!res.ok) {
          setData(null);
          setErrorMsg(body.error || "Unable to load admin overview.");
          return;
        }
        setErrorMsg(null);
        setData(body);
      })
      .catch(() => {
        if (!cancelled) {
          setHttpStatus(500);
          setErrorMsg("Network error loading admin overview.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  const handleBookingDecision = async (
    bookingId: string,
    action: "approve" | "reject"
  ) => {
    setBusyId(bookingId);
    setActionMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/operator/bookings/${encodeURIComponent(bookingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        booking?: Booking;
        error?: string;
      };
      if (!res.ok || !body.booking) {
        setErrorMsg(body.error || `Unable to ${action} booking.`);
        return;
      }
      setActionMessage(
        `Booking ${body.booking.reference} marked ${body.booking.status}.`
      );
      await Promise.all([loadOverview(), refreshAll()]);
    } catch {
      setErrorMsg("Network error updating booking.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSignalStatus = async (signalId: string, status: SignalStatus) => {
    setBusyId(signalId);
    setActionMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/signals/${encodeURIComponent(signalId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        signal?: CommunitySignal;
        error?: string;
      };
      if (!res.ok || !body.signal) {
        setErrorMsg(body.error || "Unable to update signal status.");
        return;
      }
      updateSignalLocal(body.signal);
      setActionMessage(`Signal "${body.signal.title}" updated to ${status}.`);
      await loadOverview();
    } catch {
      setErrorMsg("Network error updating signal status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Obsidian Hero (always renders <h1> across 401/403/200) */}
      <section className="relative overflow-hidden bg-[var(--cg-ink)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-12 border-b-2 border-[var(--cg-coral)]">
        <TopographicPattern variant="obsidian" />
        <div className="relative z-10 max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[var(--cg-amber)]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Platform Governance &amp; Ledger
            </div>
            <h1 className="font-display text-[clamp(2.5rem,7.2vw,5.25rem)] leading-[0.86]">
              ADMIN CONSOLE
            </h1>
            <p className="font-editorial italic text-lg text-[var(--cg-cream)]/85 max-w-2xl">
              Platform-wide KPIs, pending request approvals, transaction ledger,
              and community signal resolution.
            </p>
          </div>

          {httpStatus === 200 && (
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--cg-cream)]/40 text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-crimson)] hover:border-[var(--cg-crimson)] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-8">
        {loading && !data && httpStatus === null && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 text-center font-mono text-xs uppercase tracking-widest text-[var(--cg-muted)]">
            Verifying Admin Access...
          </div>
        )}

        {/* 401 Unauthenticated */}
        {httpStatus === 401 && (
          <section className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] p-6 sm:p-8 max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
              <Lock className="w-4 h-4" /> HTTP 401 · Sign In Required
            </div>
            <h2 className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)]">
              AUTHENTICATION REQUIRED
            </h2>
            <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
              {errorMsg ||
                "You must sign in with an administrator account to access the CommonGround platform overview."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/profile?redirect=/admin"
                className="group inline-flex items-center gap-2 px-6 py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors"
              >
                <span>SIGN IN TO CONTINUE</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/explore"
                className="px-5 py-3 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] inline-flex items-center"
              >
                Return to Explore
              </Link>
            </div>
          </section>
        )}

        {/* 403 Forbidden */}
        {httpStatus === 403 && (
          <section className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] p-6 sm:p-8 max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
              <ShieldAlert className="w-4 h-4" /> HTTP 403 · Admin Access
              Required
            </div>
            <h2 className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)]">
              ADMINISTRATOR ROLE REQUIRED
            </h2>
            <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
              {errorMsg ||
                "Your current session does not have administrator privileges."}{" "}
              {user && (
                <span>
                  Signed in as <strong>{user.email}</strong> (role:{" "}
                  <code className="font-mono">{user.role}</code>).
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/profile"
                className="group inline-flex items-center gap-2 px-5 py-3 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-display text-base tracking-wide hover:bg-[var(--cg-crimson)] transition-colors"
              >
                <span>SWITCH ACCOUNT</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/operator"
                className="px-5 py-3 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] inline-flex items-center"
              >
                Open Operator Portal
              </Link>
            </div>
          </section>
        )}

        {errorMsg && httpStatus !== 401 && httpStatus !== 403 && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {actionMessage && (
          <div className="bg-[var(--cg-surface)] border-2 border-[#2D6A4F] px-4 py-3 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {/* Authorized Admin Dashboard */}
        {httpStatus === 200 && data && (
          <>
            {/* KPIs */}
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <KpiCard
                label="Gross Volume"
                value={`$${data.stats.grossVolumeUsd.toFixed(2)}`}
                sub="USD Normalized"
                icon={<DollarSign className="w-4 h-4 text-[#2D6A4F]" />}
              />
              <KpiCard
                label="Open Spaces"
                value={String(data.stats.spaces)}
                sub="Global Catalogue"
                icon={<Trees className="w-4 h-4 text-[var(--cg-teal)]" />}
              />
              <KpiCard
                label="Total Bookings"
                value={String(data.stats.bookings)}
                sub={`${data.pendingBookings.length} pending`}
                icon={<CheckCircle2 className="w-4 h-4 text-[var(--cg-crimson)]" />}
              />
              <KpiCard
                label="Active Subs"
                value={String(data.stats.activeSubscriptions)}
                sub="Visitor & Operator"
                icon={<CreditCard className="w-4 h-4 text-[var(--cg-coral)]" />}
              />
              <KpiCard
                label="Registered Users"
                value={String(data.stats.users)}
                sub={`${data.stats.operators} operators`}
                icon={<Users className="w-4 h-4 text-[var(--cg-ink)]" />}
              />
              <KpiCard
                label="Community Signals"
                value={String(data.stats.signals)}
                sub="Parkability & Civic"
                icon={<Megaphone className="w-4 h-4 text-[var(--cg-amber)]" />}
              />
            </section>

            {/* Pending Bookings */}
            <section className="space-y-4">
              <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                PENDING BOOKINGS ({data.pendingBookings.length})
              </h2>
              {data.pendingBookings.length === 0 ? (
                <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 text-sm text-[var(--cg-muted)]">
                  All request-based bookings have been reviewed.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.pendingBookings.map((bk) => {
                    const spaceObj = spaces.find((s) => s.id === bk.spaceId);
                    return (
                      <div
                        key={bk.id}
                        className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs font-mono flex-wrap">
                            <span className="font-bold text-[var(--cg-ink)]">
                              {bk.reference}
                            </span>
                            <span className="px-2 py-0.5 bg-[var(--cg-amber)]/25 text-[var(--cg-ink)] uppercase">
                              Pending
                            </span>
                            {bk.paymentStatus && (
                              <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] uppercase">
                                {bk.paymentStatus}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-[var(--cg-ink)]">
                            {spaceObj?.name || bk.spaceId} · {bk.visitDate} (
                            {bk.startTime}–{bk.endTime})
                          </div>
                          <div className="text-xs text-[var(--cg-muted)]">
                            {bk.visitorDetails.name}
                            {bk.visitorDetails.contact
                              ? ` · ${bk.visitorDetails.contact}`
                              : ""}{" "}
                            · {bk.visitorCount} visitors · {bk.activity}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() =>
                              handleBookingDecision(bk.id, "approve")
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#2D6A4F] text-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() =>
                              handleBookingDecision(bk.id, "reject")
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Transactions */}
            <section className="space-y-4">
              <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                RECENT TRANSACTIONS ({data.recentTransactions.length})
              </h2>
              {data.recentTransactions.length === 0 ? (
                <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 text-sm text-[var(--cg-muted)]">
                  No commercial transactions recorded yet.
                </div>
              ) : (
                <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="bg-[var(--cg-cream)] border-b-2 border-[var(--cg-ink)] font-mono uppercase text-[var(--cg-muted)]">
                      <tr>
                        <th className="px-4 py-3">Reference</th>
                        <th className="px-4 py-3">Kind</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">USD Equiv</th>
                        <th className="px-4 py-3">Fee / Net</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cg-border)]">
                      {data.recentTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">
                            {tx.reference}
                          </td>
                          <td className="px-4 py-3 font-mono uppercase whitespace-nowrap">
                            {tx.kind}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {tx.userEmail || "Guest"} · {tx.paymentBrand} ••••{" "}
                            {tx.last4}
                          </td>
                          <td className="px-4 py-3 font-semibold whitespace-nowrap">
                            {formatMoney(tx.amount, tx.currency)} ({tx.currency})
                          </td>
                          <td className="px-4 py-3 font-mono whitespace-nowrap">
                            ${tx.amountUsd.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 font-mono text-[var(--cg-muted)] whitespace-nowrap">
                            ${tx.platformFeeUsd.toFixed(2)} / $
                            {tx.netOperatorAmountUsd.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 font-mono uppercase text-[10px] border ${
                                tx.status === "succeeded"
                                  ? "bg-[#2D6A4F]/15 text-[#2D6A4F] border-[#2D6A4F]/30"
                                  : "bg-[var(--cg-crimson)]/15 text-[var(--cg-crimson)] border-[var(--cg-crimson)]/30"
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Community Signals */}
            <section className="space-y-4">
              <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                COMMUNITY SIGNALS RESOLUTION ({data.recentSignals.length})
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                {data.recentSignals.map((sig) => (
                  <div
                    key={sig.id}
                    className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono uppercase">
                        <span className="text-[var(--cg-crimson)]">
                          {sig.type === "observation"
                            ? "Parkability"
                            : "CivicSignal"}
                        </span>
                        <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)]">
                          {sig.status}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-[var(--cg-ink)] mt-1">
                        {sig.title}
                      </div>
                      <div className="text-xs text-[var(--cg-muted)] mt-0.5">
                        {sig.location}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--cg-border)]">
                      {(["submitted", "needs_review", "resolved"] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyId === sig.id || sig.status === st}
                            onClick={() => handleSignalStatus(sig.id, st)}
                            className={`px-2.5 py-1 text-[11px] font-mono uppercase border ${
                              sig.status === st
                                ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                                : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)] cursor-pointer disabled:opacity-50"
                            }`}
                          >
                            {st.replace("_", " ")}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 min-w-0">
      <div className="flex items-center justify-between text-xs font-mono uppercase text-[var(--cg-muted)]">
        <span className="truncate">{label}</span>
        {icon}
      </div>
      <div className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)] mt-2 truncate">
        {value}
      </div>
      <div className="text-[11px] font-mono text-[var(--cg-muted)] mt-1 truncate">
        {sub}
      </div>
    </div>
  );
}
