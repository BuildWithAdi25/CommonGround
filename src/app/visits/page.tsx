"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Users, XCircle, ArrowRight } from "lucide-react";
import { BookingStatus } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";

const STATUS_STYLE: Record<BookingStatus, string> = {
  Draft: "bg-black/10 text-[var(--cg-ink)]",
  Pending: "bg-[var(--cg-amber)]/25 text-[var(--cg-ink)]",
  Confirmed: "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)]",
  Rejected: "bg-[var(--cg-crimson)]/15 text-[var(--cg-crimson)]",
  Cancelled: "bg-black/10 text-[var(--cg-muted)] line-through",
  Completed: "bg-[var(--cg-ink)] text-[var(--cg-cream)]",
};

export default function MyVisitsPage() {
  const { bookings, spaces, cancelBooking, rescheduleBooking } = useSignals();
  const [filter, setFilter] = useState<
    "all" | "Confirmed" | "Pending" | "Cancelled"
  >("all");
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");

  const filtered = bookings.filter((b) =>
    filter === "all" ? true : b.status === filter
  );

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      <section className="bg-[var(--cg-teal)] text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-12">
        <div className="max-w-7xl mx-auto space-y-3">
          <p className="text-xs font-mono uppercase tracking-widest opacity-80">
            Visit & Reservation Manager
          </p>
          <h1 className="font-display text-5xl sm:text-7xl leading-[0.88]">
            MY VISITS
          </h1>
          <p className="text-sm sm:text-base opacity-90 max-w-2xl">
            Manage your planned visits, confirmed demo bookings, and pending
            reservation requests.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-10 space-y-8">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--cg-border)] pb-4">
          {(["all", "Confirmed", "Pending", "Cancelled"] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-4 py-2 text-xs font-mono uppercase cursor-pointer transition-colors ${
                  filter === tab
                    ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                    : "bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)] hover:border-[var(--cg-ink)]"
                }`}
              >
                {tab === "all" ? `All (${bookings.length})` : tab}
              </button>
            )
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-10 text-center space-y-4">
            <p className="font-display text-3xl text-[var(--cg-ink)]">
              NO VISITS YET
            </p>
            <p className="text-sm text-[var(--cg-muted)] max-w-md mx-auto">
              Explore open spaces and select a date and time to plan a visit or
              submit a demo booking.
            </p>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg"
            >
              EXPLORE SPACES <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {filtered.map((booking) => {
              const space = spaces.find((s) => s.id === booking.spaceId);
              return (
                <article
                  key={booking.id}
                  className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                        Ref: {booking.reference} · Demo Booking
                      </span>
                      <h2 className="font-display text-2xl text-[var(--cg-ink)] mt-0.5">
                        {space?.name ?? booking.spaceId}
                      </h2>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[booking.status]}`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs text-[var(--cg-ink)] py-3 border-y border-[var(--cg-border)]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--cg-muted)]" />
                      <span>{booking.visitDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--cg-muted)]" />
                      <span>
                        {booking.startTime}–{booking.endTime}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[var(--cg-muted)]" />
                      <span>{booking.visitorCount}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--cg-muted)]">
                      {booking.accessType} · {booking.activity}
                    </span>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/spaces/${booking.spaceId}`}
                        className="px-3 py-1.5 border border-[var(--cg-border)] font-medium hover:border-[var(--cg-ink)]"
                      >
                        View Space
                      </Link>
                      {booking.status !== "Cancelled" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleId(booking.id);
                              setNewDate(booking.visitDate);
                              setNewStart(booking.startTime);
                              setNewEnd(booking.endTime);
                            }}
                            className="px-3 py-1.5 border border-[var(--cg-border)] font-medium hover:border-[var(--cg-ink)] cursor-pointer"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelBooking(booking.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[var(--cg-crimson)] border border-[var(--cg-crimson)]/30 hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel (Demo)
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {rescheduleId === booking.id && (
                    <div className="pt-3 border-t border-[var(--cg-border)] grid sm:grid-cols-4 gap-2 items-end">
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
                      />
                      <input
                        type="time"
                        value={newStart}
                        onChange={(e) => setNewStart(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
                      />
                      <input
                        type="time"
                        value={newEnd}
                        onChange={(e) => setNewEnd(e.target.value)}
                        className="px-2 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (newDate && newEnd > newStart) {
                              rescheduleBooking(
                                booking.id,
                                newDate,
                                newStart,
                                newEnd
                              );
                              setRescheduleId(null);
                            }
                          }}
                          className="flex-1 py-1.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRescheduleId(null)}
                          className="px-2 py-1.5 border border-[var(--cg-border)] text-xs cursor-pointer"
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
    </div>
  );
}
