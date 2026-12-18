"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  LogIn,
  LogOut,
  Receipt,
  Users,
  XCircle,
} from "lucide-react";
import { Booking, BookingStatus, PaymentStatus } from "@/lib/types";
import { formatMoney } from "@/lib/plansData";
import { getSpaceImage } from "@/lib/spaceVisuals";
import { useSignals } from "@/components/SignalContext";
import { CheckoutModal } from "@/components/CheckoutModal";
import { TopographicPattern } from "@/components/TopographicPattern";

const STATUS_STYLE: Record<BookingStatus, string> = {
  Draft: "bg-black/10 text-[var(--cg-ink)] border border-[var(--cg-ink)]/25",
  Pending:
    "bg-[var(--cg-amber)]/25 text-[var(--cg-ink)] border border-[var(--cg-amber)]/60",
  Confirmed:
    "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border border-[var(--cg-teal)]/40",
  Rejected:
    "bg-[var(--cg-crimson)]/15 text-[var(--cg-crimson)] border border-[var(--cg-crimson)]/40",
  Cancelled:
    "bg-black/10 text-[var(--cg-muted)] border border-[var(--cg-ink)]/20 line-through",
  Completed:
    "bg-[var(--cg-ink)] text-[var(--cg-cream)] border border-[var(--cg-ink)]",
};

const PAYMENT_LABEL: Record<
  PaymentStatus,
  { label: string; classes: string }
> = {
  free: {
    label: "Free / Open Access",
    classes: "bg-[var(--cg-teal)]/10 text-[var(--cg-teal)]",
  },
  pending_payment: {
    label: "Payment Pending",
    classes: "bg-[var(--cg-amber)]/25 text-[var(--cg-ink)]",
  },
  pending_approval: {
    label: "Awaiting Host Approval",
    classes: "bg-[var(--cg-amber)]/20 text-[var(--cg-ink)]",
  },
  paid: {
    label: "Paid",
    classes: "bg-emerald-700/15 text-emerald-800",
  },
  refunded: {
    label: "Refunded",
    classes: "bg-[var(--cg-crimson)]/15 text-[var(--cg-crimson)]",
  },
};

export default function MyVisitsPage() {
  const {
    bookings,
    spaces,
    cancelBooking,
    rescheduleBooking,
    checkInSpace,
    user,
  } = useSignals();
  const [filter, setFilter] = useState<
    "all" | "Confirmed" | "Pending" | "Cancelled" | "Completed"
  >("all");
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [openPassId, setOpenPassId] = useState<string | null>(null);
  const [copiedPassId, setCopiedPassId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [payBooking, setPayBooking] = useState<Booking | null>(null);

  const filtered = bookings.filter((b) =>
    filter === "all" ? true : b.status === filter
  );

  const handleCancel = async (booking: Booking) => {
    setActionFeedback(null);
    setBusyId(booking.id);
    const res = await cancelBooking(booking.id);
    setBusyId(null);
    if (!res.ok) {
      setActionFeedback({
        type: "error",
        text: res.error ?? "Unable to cancel booking.",
      });
      return;
    }
    const refunded = res.booking?.paymentStatus === "refunded";
    setActionFeedback({
      type: "ok",
      text: refunded
        ? `Reservation ${booking.reference} cancelled and payment refunded.`
        : `Reservation ${booking.reference} cancelled.`,
    });
  };

  const handleRescheduleSave = async (booking: Booking) => {
    setActionFeedback(null);
    if (!newDate || !newStart || !newEnd || newEnd <= newStart) {
      setActionFeedback({
        type: "error",
        text: "End time must be later than start time.",
      });
      return;
    }
    setBusyId(booking.id);
    const res = await rescheduleBooking(booking.id, newDate, newStart, newEnd);
    setBusyId(null);
    if (!res.ok) {
      setActionFeedback({
        type: "error",
        text: res.error ?? "Unable to reschedule reservation.",
      });
      return;
    }
    setRescheduleId(null);
    setActionFeedback({
      type: "ok",
      text: `Rescheduled ${booking.reference} to ${newDate} (${newStart}–${newEnd}).`,
    });
  };

  const handleVisitCheckIn = async (
    booking: Booking,
    action: "checkin" | "checkout"
  ) => {
    setActionFeedback(null);
    setBusyId(booking.id);
    const res = await checkInSpace(
      booking.spaceId,
      action,
      booking.visitorCount,
      booking.visitorDetails.name
    );
    setBusyId(null);
    if (!res.ok) {
      setActionFeedback({
        type: "error",
        text: res.error ?? "Unable to update live occupancy.",
      });
      return;
    }
    if (res.space) {
      setActionFeedback({
        type: "ok",
        text:
          action === "checkin"
            ? `Checked in (+${booking.visitorCount}) at ${res.space.name}. Live occupancy: ${res.space.currentOccupancy}/${res.space.capacity}.`
            : `Checked out (-${booking.visitorCount}) at ${res.space.name}. Live occupancy: ${res.space.currentOccupancy}/${res.space.capacity}.`,
      });
    }
  };

  const paySpace = payBooking
    ? spaces.find((s) => s.id === payBooking.spaceId)
    : undefined;

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Teal/Obsidian Header */}
      <section className="relative bg-[var(--cg-teal)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-10 sm:py-14 border-b-2 border-[var(--cg-ink)] overflow-hidden">
        <TopographicPattern variant="obsidian" className="opacity-35" />
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 right-0 w-[22%] bg-[var(--cg-ink)]/90 pointer-events-none"
          style={{ clipPath: "polygon(32% 0, 100% 0, 100% 100%, 0% 100%)" }}
        >
          <TopographicPattern variant="obsidian" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3 min-w-0 max-w-3xl">
            <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-cream)]/85">
              Visit, Pass &amp; Reservation Manager
            </p>
            <h1 className="font-display text-[clamp(2.55rem,6.5vw,5rem)] leading-[0.88] text-[var(--cg-cream)]">
              MY VISITS
            </h1>
            <p className="font-editorial italic text-lg sm:text-xl text-[var(--cg-cream)]/95 max-w-2xl leading-snug">
              Track confirmed bookings, paid passes, pending operator approvals,
              and live arrival check-ins.
            </p>
          </div>
          {user && (
            <span className="px-3.5 py-1.5 bg-[#111111]/85 border border-white/25 text-xs font-mono text-[var(--cg-cream)]">
              Signed in as {user.name}
            </span>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-6">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b-2 border-[var(--cg-ink)]/15 pb-4">
          {(
            ["all", "Confirmed", "Pending", "Completed", "Cancelled"] as const
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 sm:px-4 py-2 text-xs font-mono uppercase cursor-pointer transition-colors border-[1.5px] ${
                filter === tab
                  ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                  : "bg-[var(--cg-surface)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25 hover:border-[var(--cg-ink)]"
              }`}
            >
              {tab === "all" ? `All (${bookings.length})` : tab}
            </button>
          ))}
        </div>

        {actionFeedback && (
          <div
            role="status"
            className={`p-3.5 border-[1.5px] text-xs font-mono flex items-center gap-2 ${
              actionFeedback.type === "ok"
                ? "bg-[var(--cg-teal)]/12 border-[var(--cg-teal)] text-[var(--cg-ink)]"
                : "bg-[var(--cg-crimson)]/12 border-[var(--cg-crimson)] text-[var(--cg-crimson)]"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionFeedback.text}</span>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 sm:p-10 text-center space-y-4">
            <p className="font-display text-3xl text-[var(--cg-ink)]">
              NO VISITS YET
            </p>
            <p className="text-sm text-[var(--cg-muted)] max-w-md mx-auto">
              Explore open spaces and select a date and time to plan a visit or
              book a timed slot or day pass.
            </p>
            <Link
              href="/explore"
              className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] border border-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <span>EXPLORE SPACES</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {filtered.map((booking) => {
              const space = spaces.find((s) => s.id === booking.spaceId);
              const imageSrc = space
                ? getSpaceImage(space)
                : "/images/hero-commons.png";
              const payStatus: PaymentStatus =
                booking.paymentStatus ??
                (booking.accessType === "Request Based"
                  ? "pending_approval"
                  : "free");
              const payBadge = PAYMENT_LABEL[payStatus];
              const isBusy = busyId === booking.id;
              const isActiveVisit =
                booking.status === "Confirmed" &&
                space?.listingStatus !== "paused";

              return (
                <article
                  key={booking.id}
                  className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-5 sm:p-6 space-y-4 min-w-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="relative w-14 h-14 shrink-0 border border-[var(--cg-ink)] overflow-hidden bg-[var(--cg-ink)]">
                        <Image
                          src={imageSrc}
                          alt={space?.name ?? booking.spaceId}
                          fill
                          loading="eager"
                          unoptimized={
                            imageSrc.startsWith("data:") ||
                            imageSrc.startsWith("blob:")
                          }
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] truncate">
                          Ref: {booking.reference} ·{" "}
                          {booking.passType === "day_pass"
                            ? "Day Pass"
                            : booking.passType === "slot"
                              ? "Slot Reservation"
                              : "Visit Plan"}
                        </span>
                        <h2 className="font-display text-2xl text-[var(--cg-ink)] mt-0.5 leading-tight break-words">
                          {space?.name ?? booking.spaceId}
                        </h2>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-[11px] font-mono uppercase font-semibold shrink-0 ${STATUS_STYLE[booking.status]}`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs font-mono text-[var(--cg-ink)] py-3 border-y border-[var(--cg-border)]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-[var(--cg-crimson)] shrink-0" />
                      <span className="truncate">{booking.visitDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-[var(--cg-crimson)] shrink-0" />
                      <span className="truncate">
                        {booking.startTime}–{booking.endTime}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Users className="w-3.5 h-3.5 text-[var(--cg-crimson)] shrink-0" />
                      <span>{booking.visitorCount}</span>
                    </div>
                  </div>

                  {/* Payment & Receipt Summary */}
                  <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/20 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Receipt className="w-3.5 h-3.5 text-[var(--cg-muted)] shrink-0" />
                      <span
                        className={`px-2 py-0.5 text-[11px] font-mono font-semibold ${payBadge.classes}`}
                      >
                        {payBadge.label}
                      </span>
                      {typeof booking.amountPaid === "number" &&
                        booking.currency && (
                          <span className="font-mono font-semibold text-[var(--cg-ink)]">
                            {formatMoney(booking.amountPaid, booking.currency)}
                          </span>
                        )}
                      {typeof booking.discountApplied === "number" &&
                        booking.discountApplied > 0 &&
                        booking.currency && (
                          <span className="font-mono text-[11px] text-[var(--cg-teal)]">
                            (Saved{" "}
                            {formatMoney(
                              booking.discountApplied,
                              booking.currency
                            )}
                            )
                          </span>
                        )}
                    </div>

                    {payStatus === "pending_payment" &&
                      booking.status !== "Cancelled" &&
                      space && (
                        <button
                          type="button"
                          onClick={() => setPayBooking(booking)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--cg-coral)] text-[var(--cg-ink)] border border-[var(--cg-ink)] font-mono font-semibold text-[11px] cursor-pointer hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors"
                        >
                          <CreditCard className="w-3 h-3" /> Complete Payment
                        </button>
                      )}
                  </div>

                  {booking.operatorNote && (
                    <p className="text-xs italic text-[var(--cg-muted)] border-l-2 border-[var(--cg-crimson)] pl-2.5">
                      Host note: {booking.operatorNote}
                    </p>
                  )}

                  {/* Live Check-in / Check-out Bar for Confirmed Visits */}
                  {isActiveVisit && space && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <span className="font-mono text-[11px] text-[var(--cg-muted)]">
                        Live occupancy: {space.currentOccupancy}/{space.capacity}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleVisitCheckIn(booking, "checkin")
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--cg-teal)] text-[var(--cg-cream)] border border-[var(--cg-ink)] text-[11px] font-mono cursor-pointer disabled:opacity-50"
                        >
                          <LogIn className="w-3 h-3" /> Check In
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || space.currentOccupancy === 0}
                          onClick={() =>
                            void handleVisitCheckIn(booking, "checkout")
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--cg-ink)]/30 bg-[var(--cg-cream)] text-[11px] font-mono cursor-pointer disabled:opacity-40"
                        >
                          <LogOut className="w-3 h-3" /> Check Out
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                    <span className="font-mono text-[11px] text-[var(--cg-muted)]">
                      {booking.accessType} · {booking.activity}
                    </span>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/spaces/${booking.spaceId}`}
                        className="group inline-flex items-center gap-1 px-3 py-1.5 border border-[var(--cg-ink)]/35 bg-[var(--cg-cream)] font-mono text-[11px] uppercase font-medium hover:border-[var(--cg-ink)]"
                      >
                        <span>View Space</span>
                        <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                      </Link>
                      {booking.status !== "Cancelled" &&
                        booking.status !== "Rejected" &&
                        booking.status !== "Completed" && (
                          <>
                            {booking.status === "Confirmed" &&
                              booking.accessType !== "Open Access" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenPassId((prev) =>
                                      prev === booking.id ? null : booking.id
                                    )
                                  }
                                  className="px-3 py-1.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-mono text-[11px] uppercase cursor-pointer hover:bg-[var(--cg-crimson)] transition-colors"
                                >
                                  {openPassId === booking.id
                                    ? "Hide Pass"
                                    : "Show Pass"}
                                </button>
                              )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRescheduleId(booking.id);
                                setNewDate(booking.visitDate);
                                setNewStart(booking.startTime);
                                setNewEnd(booking.endTime);
                              }}
                              className="px-3 py-1.5 border border-[var(--cg-ink)]/35 bg-[var(--cg-cream)] font-mono text-[11px] uppercase font-medium hover:border-[var(--cg-ink)] cursor-pointer disabled:opacity-50"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCancel(booking)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[var(--cg-crimson)] border border-[var(--cg-crimson)]/45 hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] font-mono text-[11px] uppercase transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              {payStatus === "paid"
                                ? "Cancel & Refund"
                                : "Cancel"}
                            </button>
                          </>
                        )}
                    </div>
                  </div>

                  {openPassId === booking.id &&
                    booking.status === "Confirmed" &&
                    booking.accessType !== "Open Access" && (
                      <div className="mt-3 bg-[var(--cg-ink)] text-[var(--cg-cream)] p-4 border-[1.5px] border-[var(--cg-ink)] space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-mono uppercase">
                          <span className="text-[var(--cg-coral)]">
                            Digital Entry Pass
                          </span>
                          <span>{booking.reference}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <div className="space-y-1 text-xs min-w-0">
                            <p className="font-display text-xl leading-none">
                              {space?.name ?? booking.spaceId}
                            </p>
                            <p className="opacity-80 font-mono">
                              {booking.visitDate} · {booking.startTime}–
                              {booking.endTime}
                            </p>
                            <p className="opacity-80">
                              {booking.visitorCount} visitors ·{" "}
                              {booking.activity}
                            </p>
                          </div>
                          <svg
                            viewBox="0 0 96 36"
                            className="w-24 h-9 shrink-0 bg-[var(--cg-cream)] p-1"
                            aria-label={`Pass barcode for ${booking.reference}`}
                          >
                            {booking.reference.split("").map((ch, idx) => {
                              const code = ch.charCodeAt(0);
                              const w = (code % 3) + 1.5;
                              return (
                                <rect
                                  key={idx}
                                  x={4 + idx * 11}
                                  y={3}
                                  width={w}
                                  height={30}
                                  fill="#111111"
                                />
                              );
                            })}
                          </svg>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/15 text-xs">
                          <span className="opacity-70 font-mono">
                            Present at venue gate
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              const text = `*CommonGround Entry Pass*\nRef: ${booking.reference}\nVenue: ${space?.name ?? booking.spaceId}\nDate: ${booking.visitDate} (${booking.startTime}–${booking.endTime})\nVisitors: ${booking.visitorCount} · ${booking.activity}`;
                              try {
                                await navigator.clipboard.writeText(text);
                                setCopiedPassId(booking.id);
                                setTimeout(() => setCopiedPassId(null), 2000);
                              } catch {
                                // Ignore clipboard errors
                              }
                            }}
                            className="px-3 py-1 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-mono uppercase text-[11px] font-semibold cursor-pointer"
                          >
                            {copiedPassId === booking.id
                              ? "Copied!"
                              : "Copy Pass Details"}
                          </button>
                        </div>
                      </div>
                    )}

                  {rescheduleId === booking.id && (
                    <div className="pt-3 border-t border-[var(--cg-border)] grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-xs font-mono"
                      />
                      <input
                        type="time"
                        value={newStart}
                        onChange={(e) => setNewStart(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-xs font-mono"
                      />
                      <input
                        type="time"
                        value={newEnd}
                        onChange={(e) => setNewEnd(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-xs font-mono"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRescheduleSave(booking)}
                          className="flex-1 py-1.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRescheduleId(null)}
                          className="px-2.5 py-1.5 border border-[var(--cg-ink)]/30 bg-[var(--cg-cream)] text-xs cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {payBooking && paySpace && (
        <CheckoutModal
          open={Boolean(payBooking)}
          onClose={() => setPayBooking(null)}
          mode="booking"
          bookingDraft={{
            bookingId: payBooking.id,
            space: paySpace,
            visitDate: payBooking.visitDate,
            startTime: payBooking.startTime,
            endTime: payBooking.endTime,
            visitorCount: payBooking.visitorCount,
            activity: payBooking.activity,
            visitorName: payBooking.visitorDetails.name,
            contact: payBooking.visitorDetails.contact,
            passType:
              payBooking.passType === "day_pass" ? "day_pass" : "slot",
          }}
          onSuccess={() => setPayBooking(null)}
        />
      )}
    </div>
  );
}
