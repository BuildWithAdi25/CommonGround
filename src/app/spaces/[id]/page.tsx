"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Megaphone,
  Share2,
  Trees,
  Users,
} from "lucide-react";
import { ActivityCategory, Booking } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";

export default function SpaceDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    spaces,
    resources,
    slots,
    signals,
    bookings,
    preferences,
    toggleSaveSpace,
    createBooking,
  } = useSignals();

  const space = spaces.find((s) => s.id === params.id);
  const spaceResources = useMemo(
    () => resources.filter((r) => r.spaceId === params.id && r.isActive),
    [resources, params.id]
  );

  const spaceSignals = useMemo(
    () =>
      signals.filter(
        (s) =>
          s.spaceId === params.id ||
          (space &&
            s.location.toLowerCase().includes(space.name.toLowerCase().split(" ")[0]))
      ),
    [signals, params.id, space]
  );

  const parkabilitySignals = spaceSignals.filter(
    (s) => s.type === "observation"
  );
  const civicSignals = spaceSignals.filter((s) => s.type !== "observation");

  // Booking form state
  const [visitDate, setVisitDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [startTime, setStartTime] = useState("09:30");
  const [endTime, setEndTime] = useState("11:30");
  const [visitorCount, setVisitorCount] = useState(2);
  const [activity, setActivity] = useState<ActivityCategory>(
    space?.activities[0] ?? "Walking"
  );
  const [selectedResourceId, setSelectedResourceId] = useState(
    spaceResources[0]?.id ?? ""
  );
  const [visitorName, setVisitorName] = useState("");
  const [visitorContact, setVisitorContact] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );
  const [shareCopied, setShareCopied] = useState(false);

  if (!space) {
    return (
      <div className="min-h-screen bg-[var(--cg-cream)] p-10 text-center space-y-4">
        <h1 className="font-display text-4xl text-[var(--cg-ink)]">
          SPACE NOT FOUND
        </h1>
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg"
        >
          <ArrowLeft className="w-4 h-4" /> BACK TO EXPLORE
        </Link>
      </div>
    );
  }

  const todayStr = new Date().toISOString().split("T")[0];
  const selectedResource = spaceResources.find(
    (r) => r.id === (selectedResourceId || spaceResources[0]?.id)
  );
  const maxCapacity = selectedResource?.capacity ?? 80;

  const isSaved = preferences.savedSpaces.includes(space.id);
  const activeResourceSlots = slots.filter(
    (sl) => sl.resourceId === (selectedResourceId || spaceResources[0]?.id)
  );

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleConfirmBooking = () => {
    setBookingError(null);
    if (space.accessType === "Request Based" && !visitorContact.trim()) {
      setBookingError(
        "Please provide an email or phone number for operator follow-up."
      );
      return;
    }
    const status =
      space.accessType === "Request Based" ? "Pending" : "Confirmed";
    const res = createBooking({
      spaceId: space.id,
      resourceId: selectedResourceId || undefined,
      visitDate,
      startTime,
      endTime,
      visitorCount: Math.min(maxCapacity, visitorCount),
      activity,
      visitorDetails: {
        name: visitorName.trim() || "Guest Visitor",
        contact: visitorContact.trim() || undefined,
      },
      status,
      accessType: space.accessType,
      isDemo: true,
    });

    if (!res.ok) {
      setBookingError(res.error ?? "Unable to complete booking.");
      return;
    }
    setConfirmedBooking(res.booking ?? null);
    setShowConfirm(false);
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* 1. DESTINATION HERO HEADER */}
      <section
        className="text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-12"
        style={{ backgroundColor: space.accentColor }}
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest bg-black/25 px-3 py-1.5 hover:bg-black/40 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore
            </Link>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleSaveSpace(space.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-black/25 hover:bg-black/40 cursor-pointer"
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${isSaved ? "fill-current text-[var(--cg-amber)]" : ""}`}
                />
                {isSaved ? "Saved" : "Save Space"}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-black/25 hover:bg-black/40 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                {shareCopied ? "Link Copied" : "Share"}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase">
              <span className="px-2.5 py-0.5 bg-black/30">{space.category}</span>
              <span className="px-2.5 py-0.5 bg-white/20">{space.accessType}</span>
              {space.isDemo && (
                <span className="px-2.5 py-0.5 bg-white/20">
                  {space.verificationStatus}
                </span>
              )}
            </div>
            <h1 className="font-display text-5xl sm:text-7xl leading-[0.88]">
              {space.name}
            </h1>
            <p className="flex flex-wrap items-center gap-3 text-sm opacity-90">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                {space.address}
              </span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${space.name} ${space.address}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-xs font-mono uppercase bg-black/25 px-2.5 py-1 hover:bg-black/40"
              >
                Get Directions ↗
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* 2. MAIN CONTENT + PLAN & BOOK SIDEBAR */}
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-12 grid lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Overview, Amenities, Parkability, CivicSignal */}
        <div className="lg:col-span-7 space-y-10">
          {/* Overview */}
          <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-4">
            <h2 className="font-display text-2xl text-[var(--cg-ink)]">
              SPACE OVERVIEW
            </h2>
            <p className="text-sm sm:text-base text-[var(--cg-muted)] leading-relaxed">
              {space.description}
            </p>
            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--cg-border)] text-sm">
              <div>
                <span className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                  Opening Hours
                </span>
                <span className="font-medium text-[var(--cg-ink)]">
                  {space.openingHours}
                </span>
              </div>
              <div>
                <span className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                  Entry Information
                </span>
                <span className="font-medium text-[var(--cg-ink)]">
                  {space.entryPrice}
                </span>
              </div>
            </div>
          </section>

          {/* Amenities & Activities */}
          <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-5">
            <div>
              <h2 className="font-display text-2xl text-[var(--cg-ink)] mb-3">
                FACILITIES & AMENITIES
              </h2>
              <div className="flex flex-wrap gap-2">
                {space.amenities.map((a) => (
                  <span
                    key={a}
                    className="px-3 py-1 text-xs font-medium bg-[var(--cg-cream)] border border-[var(--cg-border)]"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--cg-border)]">
              <h3 className="font-display text-xl text-[var(--cg-ink)] mb-3">
                AVAILABLE ACTIVITIES
              </h3>
              <div className="flex flex-wrap gap-2">
                {space.activities.map((act) => (
                  <span
                    key={act}
                    className="px-3 py-1 text-xs font-medium bg-[var(--cg-teal)]/12 text-[var(--cg-teal)]"
                  >
                    {act}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Parkability Section */}
          <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trees className="w-5 h-5 text-[var(--cg-teal)]" />
                <h2 className="font-display text-2xl text-[var(--cg-ink)]">
                  PARKABILITY & COMFORT ({parkabilitySignals.length})
                </h2>
              </div>
              <Link
                href={`/parkability?new=1&spaceId=${space.id}`}
                className="px-3.5 py-1.5 bg-[var(--cg-teal)] text-[var(--cg-cream)] text-xs font-semibold"
              >
                + Add Observation
              </Link>
            </div>
            <p className="text-xs text-[var(--cg-muted)] italic">
              Community observations, not an accessibility or safety
              certification. Conditions can change.
            </p>
            {parkabilitySignals.length === 0 ? (
              <p className="text-sm text-[var(--cg-muted)]">
                No community comfort observations recorded for this space yet.
              </p>
            ) : (
              <div className="grid gap-4">
                {parkabilitySignals.map((sig) => (
                  <SignalCard key={sig.id} signal={sig} />
                ))}
              </div>
            )}
          </section>

          {/* CivicSignal Section */}
          <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[var(--cg-coral)]" />
                <h2 className="font-display text-2xl text-[var(--cg-ink)]">
                  CIVICSIGNAL REPORTS ({civicSignals.length})
                </h2>
              </div>
              <Link
                href={`/civicsignal?new=1&spaceId=${space.id}`}
                className="px-3.5 py-1.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] text-xs font-semibold"
              >
                + Report Issue
              </Link>
            </div>
            <p className="text-xs text-[var(--cg-muted)] italic">
              Community-submitted reports are not official municipal complaints.
            </p>
            {civicSignals.length === 0 ? (
              <p className="text-sm text-[var(--cg-muted)]">
                No civic issues reported for this space yet.
              </p>
            ) : (
              <div className="grid gap-4">
                {civicSignals.map((sig) => (
                  <SignalCard key={sig.id} signal={sig} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Plan & Book Engine */}
        <aside className="lg:col-span-5 bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 space-y-5 lg:sticky lg:top-6">
          <div className="border-b border-[var(--cg-border)] pb-4">
            <span className="text-xs font-mono uppercase text-[var(--cg-crimson)]">
              {space.accessType} · Demo Availability
            </span>
            <h2 className="font-display text-3xl text-[var(--cg-ink)] mt-1">
              {space.accessType === "Open Access"
                ? "PLAN YOUR VISIT"
                : space.accessType === "Reservable"
                  ? "BOOK A SLOT"
                  : "REQUEST BOOKING"}
            </h2>
          </div>

          {confirmedBooking ? (
            <div className="bg-[var(--cg-cream)] border border-[var(--cg-teal)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[var(--cg-teal)] font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {confirmedBooking.status === "Pending"
                    ? "Demo Request Submitted (Pending Approval)"
                    : space.accessType === "Open Access"
                      ? "Visit Plan Saved (Open Access)"
                      : "Demo Booking Confirmed"}
                </span>
              </div>
              <p className="text-xs font-mono text-[var(--cg-ink)]">
                Reference: <strong>{confirmedBooking.reference}</strong>
              </p>
              <p className="text-xs text-[var(--cg-muted)]">
                {confirmedBooking.visitDate} · {confirmedBooking.startTime}–
                {confirmedBooking.endTime} · {confirmedBooking.visitorCount}{" "}
                visitors ({confirmedBooking.activity})
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href="/visits"
                  className="px-4 py-2 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-sm tracking-wide"
                >
                  VIEW IN MY VISITS
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="px-4 py-2 border border-[var(--cg-border)] text-xs font-medium cursor-pointer"
                >
                  Plan Another
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {spaceResources.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                    Reservable Facility
                  </label>
                  <select
                    value={selectedResourceId}
                    onChange={(e) => setSelectedResourceId(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  >
                    {spaceResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (Cap: {r.capacity})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeResourceSlots.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                    Demo Time Slots
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {activeResourceSlots.map((sl) => {
                      const hasConflict = bookings.some(
                        (b) =>
                          b.resourceId === sl.resourceId &&
                          b.visitDate === visitDate &&
                          b.status !== "Cancelled" &&
                          b.status !== "Rejected" &&
                          !(sl.endTime <= b.startTime || sl.startTime >= b.endTime)
                      );
                      const disabled = sl.status !== "Available" || hasConflict;
                      const slotLabel = hasConflict ? "Booked" : sl.status;
                      const selected =
                        startTime === sl.startTime && endTime === sl.endTime;
                      return (
                        <button
                          key={sl.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setStartTime(sl.startTime);
                            setEndTime(sl.endTime);
                          }}
                          className={`px-2.5 py-2 text-xs border text-left transition-colors ${
                            disabled
                              ? "bg-black/5 text-[var(--cg-muted)] border-[var(--cg-border)] opacity-50 cursor-not-allowed line-through"
                              : selected
                                ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)] cursor-pointer"
                                : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)] cursor-pointer"
                          }`}
                        >
                          {sl.startTime}–{sl.endTime} ({slotLabel})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                    <Calendar className="w-3.5 h-3.5" /> Date
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                    <Users className="w-3.5 h-3.5" /> Visitors (max {maxCapacity})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxCapacity}
                    value={visitorCount}
                    onChange={(e) =>
                      setVisitorCount(
                        Math.min(maxCapacity, Math.max(1, Number(e.target.value)))
                      )
                    }
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                    <Clock className="w-3.5 h-3.5" /> Start
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                    <Clock className="w-3.5 h-3.5" /> End
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                  Purpose / Activity
                </label>
                <select
                  value={activity}
                  onChange={(e) =>
                    setActivity(e.target.value as ActivityCategory)
                  }
                  className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                >
                  {space.activities.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                  Visitor Name
                </label>
                <input
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Your name (optional for demo)"
                  className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                />
              </div>

              {space.accessType === "Request Based" && (
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                    Contact (Email or Phone) *
                  </label>
                  <input
                    type="text"
                    value={visitorContact}
                    onChange={(e) => setVisitorContact(e.target.value)}
                    placeholder="Required for operator follow-up"
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm"
                  />
                </div>
              )}

              {bookingError && (
                <p className="text-xs text-[var(--cg-crimson)] font-medium">
                  {bookingError}
                </p>
              )}

              {!showConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="w-full py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-xl tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer"
                >
                  REVIEW {space.accessType === "Open Access" ? "VISIT" : "BOOKING"}
                </button>
              ) : (
                <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)] p-4 space-y-3">
                  <p className="text-xs font-mono uppercase text-[var(--cg-crimson)]">
                    Confirm Demo{" "}
                    {space.accessType === "Open Access"
                      ? "Visit Plan"
                      : space.accessType === "Request Based"
                        ? "Request"
                        : "Reservation"}
                  </p>
                  <p className="text-xs text-[var(--cg-ink)]">
                    {visitDate} · {startTime}–{endTime} · {visitorCount}{" "}
                    visitors · {activity}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmBooking}
                      className="flex-1 py-2 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-base tracking-wide cursor-pointer"
                    >
                      CONFIRM
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConfirm(false)}
                      className="px-4 py-2 border border-[var(--cg-border)] text-xs font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
