"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  Share2,
  Trees,
  Users,
} from "lucide-react";
import { ActivityCategory, Booking } from "@/lib/types";
import { formatMoney } from "@/lib/plansData";
import { getSpaceImage } from "@/lib/spaceVisuals";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import { CheckoutModal } from "@/components/CheckoutModal";
import { TopographicPattern } from "@/components/TopographicPattern";

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function SpaceDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    spaces,
    resources,
    slots,
    signals,
    bookings,
    recentCheckins,
    preferences,
    toggleSaveSpace,
    createBooking,
    checkInSpace,
    user,
    subscriptions,
    plans,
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
            s.location
              .toLowerCase()
              .includes(space.name.toLowerCase().split(" ")[0]))
      ),
    [signals, params.id, space]
  );

  const parkabilitySignals = spaceSignals.filter(
    (s) => s.type === "observation"
  );
  const civicSignals = spaceSignals.filter((s) => s.type !== "observation");

  const spaceCheckins = useMemo(
    () => recentCheckins.filter((c) => c.spaceId === params.id).slice(0, 5),
    [recentCheckins, params.id]
  );

  const todayStr = getLocalTodayStr();

  // Live Check-in widget state
  const [partySize, setPartySize] = useState(1);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [checkInFeedback, setCheckInFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Booking form state
  const [visitDate, setVisitDate] = useState(todayStr);
  const [startTime, setStartTime] = useState("09:30");
  const [endTime, setEndTime] = useState("11:30");
  const [visitorCount, setVisitorCount] = useState(2);
  const [activity, setActivity] = useState<ActivityCategory>("Walking");
  const [selectedResourceId, setSelectedResourceId] = useState("");
  const [passType, setPassType] = useState<"slot" | "day_pass">("slot");
  const [visitorName, setVisitorName] = useState("");
  const [visitorContact, setVisitorContact] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );
  const [shareCopied, setShareCopied] = useState(false);

  const resolvedResourceId = useMemo(() => {
    if (spaceResources.some((r) => r.id === selectedResourceId)) {
      return selectedResourceId;
    }
    return spaceResources[0]?.id ?? "";
  }, [spaceResources, selectedResourceId]);

  const resolvedActivity = useMemo<ActivityCategory>(() => {
    if (space && space.activities.includes(activity)) {
      return activity;
    }
    return space?.activities[0] ?? "Walking";
  }, [space, activity]);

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

  const heroImageSrc = getSpaceImage(space);

  const selectedResource = spaceResources.find(
    (r) => r.id === resolvedResourceId
  );
  const maxCapacity = selectedResource?.capacity ?? space.capacity ?? 80;
  const isSaved = preferences.savedSpaces.includes(space.id);
  const isPaused = space.listingStatus === "paused";

  const activeResourceSlots = slots.filter(
    (sl) =>
      sl.resourceId === resolvedResourceId &&
      (sl.date === "daily" || sl.date === visitDate)
  );

  const occupancyCap = Math.max(1, space.capacity || 100);
  const occupancyCount = Math.max(0, space.currentOccupancy || 0);
  const occupancyPct = Math.min(
    100,
    Math.round((occupancyCount / occupancyCap) * 100)
  );
  const occupancyBarColor =
    occupancyPct >= 85
      ? "bg-[var(--cg-crimson)]"
      : occupancyPct >= 60
        ? "bg-[var(--cg-amber)]"
        : "bg-[var(--cg-teal)]";

  const hasPaidSlot = (space.pricing?.baseSlotPrice ?? 0) > 0;
  const hasPaidDayPass = (space.pricing?.dayPassPrice ?? 0) > 0;
  const isPaidSpace =
    !space.pricing?.isFreeEntry && (hasPaidSlot || hasPaidDayPass);

  const effectivePassType: "slot" | "day_pass" =
    passType === "day_pass" && hasPaidDayPass
      ? "day_pass"
      : hasPaidSlot
        ? "slot"
        : "day_pass";

  const resolvedVisitorName = visitorName.trim() || user?.name || "";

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

  const handleLiveCheckIn = async (action: "checkin" | "checkout") => {
    setCheckInFeedback(null);
    setCheckInLoading(true);
    const res = await checkInSpace(
      space.id,
      action,
      partySize,
      resolvedVisitorName || "Visitor"
    );
    setCheckInLoading(false);
    if (!res.ok) {
      setCheckInFeedback({
        type: "error",
        text: res.error ?? "Unable to update live occupancy.",
      });
      return;
    }
    if (res.space) {
      setCheckInFeedback({
        type: "ok",
        text:
          action === "checkin"
            ? `Checked in (+${partySize}). Live occupancy: ${res.space.currentOccupancy}/${res.space.capacity}.`
            : `Checked out (-${partySize}). Live occupancy: ${res.space.currentOccupancy}/${res.space.capacity}.`,
      });
    }
  };

  const validateBookingDraft = (): boolean => {
    setBookingError(null);
    if (isPaused) {
      setBookingError("This space is currently paused by its operator.");
      return false;
    }
    if (!visitDate || visitDate < todayStr) {
      setBookingError("Please select today or a future visit date.");
      return false;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      setBookingError("End time must be later than start time.");
      return false;
    }
    if (visitorCount < 1 || visitorCount > maxCapacity) {
      setBookingError(
        `Visitor count must be between 1 and ${maxCapacity} for this facility.`
      );
      return false;
    }
    if (space.accessType === "Request Based" && !visitorContact.trim()) {
      setBookingError(
        "Please provide an email or phone number for operator follow-up."
      );
      return false;
    }
    if (resolvedResourceId) {
      const slotBlocked = activeResourceSlots.some(
        (sl) =>
          sl.status !== "Available" &&
          (sl.date === "daily" || sl.date === visitDate) &&
          !(endTime <= sl.startTime || startTime >= sl.endTime)
      );
      if (slotBlocked) {
        setBookingError(
          "The chosen time range overlaps an unavailable slot."
        );
        return false;
      }
      const bookingConflict = bookings.some(
        (b) =>
          b.resourceId === resolvedResourceId &&
          b.visitDate === visitDate &&
          b.status !== "Cancelled" &&
          b.status !== "Rejected" &&
          !(endTime <= b.startTime || startTime >= b.endTime)
      );
      if (bookingConflict) {
        setBookingError(
          "This time range overlaps with an existing reservation for this resource."
        );
        return false;
      }
    }
    return true;
  };

  const handleReviewClick = () => {
    if (!validateBookingDraft()) return;
    if (isPaidSpace && space.accessType === "Reservable") {
      setCheckoutOpen(true);
    } else {
      setShowConfirm(true);
    }
  };

  const handleConfirmBooking = async () => {
    if (!validateBookingDraft()) return;
    setSubmittingBooking(true);
    const status =
      space.accessType === "Request Based" ? "Pending" : "Confirmed";
    const res = await createBooking({
      spaceId: space.id,
      resourceId: resolvedResourceId || undefined,
      visitDate,
      startTime,
      endTime,
      visitorCount: Math.min(maxCapacity, visitorCount),
      activity: resolvedActivity,
      visitorDetails: {
        name: resolvedVisitorName || "Guest Visitor",
        contact: visitorContact.trim() || undefined,
      },
      status,
      accessType: space.accessType,
      passType: space.accessType === "Open Access" ? "open_visit" : "slot",
      isDemo: false,
    });
    setSubmittingBooking(false);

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
        className="relative text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-12 sm:py-16 border-b-2 border-[var(--cg-ink)] overflow-hidden"
        style={{ backgroundColor: space.accentColor || "#7A0404" }}
      >
        <Image
          src={heroImageSrc}
          alt={space.name}
          fill
          loading="eager"
          unoptimized={
            heroImageSrc.startsWith("data:") ||
            heroImageSrc.startsWith("blob:")
          }
          sizes="100vw"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111111]/92 via-[#111111]/55 to-[#7A0404]/45"
        />
        <TopographicPattern variant="obsidian" className="opacity-35" />

        <div className="relative z-10 max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/explore"
              className="group inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest bg-[#111111]/75 border border-white/25 px-3.5 py-2 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />{" "}
              Back to Explore
            </Link>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleSaveSpace(space.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono uppercase bg-[#111111]/75 border border-white/25 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer"
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${isSaved ? "fill-current text-[var(--cg-amber)]" : ""}`}
                />
                {isSaved ? "Saved" : "Save Space"}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono uppercase bg-[#111111]/75 border border-white/25 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                {shareCopied ? "Link Copied" : "Share"}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase">
              <span className="px-2.5 py-0.5 bg-[#111111]/80 border border-white/20 text-[var(--cg-coral)]">
                {space.category}
              </span>
              <span className="px-2.5 py-0.5 bg-white/15 border border-white/20">
                {space.accessType}
              </span>
              <span className="px-2.5 py-0.5 bg-white/15 border border-white/20">
                {space.verificationStatus}
              </span>
              {isPaused && (
                <span className="px-2.5 py-0.5 bg-[var(--cg-ink)] text-[var(--cg-amber)] border border-[var(--cg-amber)]/50">
                  Paused by Operator
                </span>
              )}
            </div>
            <h1 className="font-display text-[clamp(2.5rem,6.5vw,5rem)] leading-[0.88] text-[var(--cg-cream)]">
              {space.name}
            </h1>
            <p className="flex flex-wrap items-center gap-3 text-sm opacity-95">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0 text-[var(--cg-coral)]" />
                {space.address}
              </span>
              {space.coordinates && (
                <span className="text-xs font-mono bg-[#111111]/70 border border-white/20 px-2 py-0.5">
                  {space.coordinates.lat.toFixed(4)}°,{" "}
                  {space.coordinates.lng.toFixed(4)}°
                </span>
              )}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${space.name} ${space.address}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-xs font-mono uppercase bg-[#111111]/70 border border-white/20 px-2.5 py-1 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
              >
                Get Directions ↗
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* 2. MAIN CONTENT + LIVE CHECK-IN + PLAN & BOOK SIDEBAR */}
      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 sm:py-12 grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Live Occupancy, Overview, Amenities, Parkability, CivicSignal */}
        <div className="lg:col-span-7 space-y-8 min-w-0">
          {/* Live Occupancy & 1-Click Check-In / Check-Out */}
          <section className="relative bg-[var(--cg-ink)] text-[var(--cg-cream)] border-2 border-[var(--cg-ink)] p-5 sm:p-6 space-y-4 overflow-hidden">
            <TopographicPattern variant="obsidian" className="opacity-45" />
            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-2 text-xs font-mono uppercase text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Live Space Capacity
                  </span>
                  <h2 className="font-display text-3xl mt-0.5">
                    {occupancyCount} / {occupancyCap} ON SITE ({occupancyPct}%)
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="checkin-party"
                    className="text-[11px] font-mono uppercase opacity-75"
                  >
                    Party:
                  </label>
                  <select
                    id="checkin-party"
                    value={partySize}
                    onChange={(e) => setPartySize(Number(e.target.value))}
                    className="px-2 py-1 bg-white/10 border border-white/25 text-xs font-mono text-[var(--cg-cream)]"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n} className="text-black">
                        {n} {n === 1 ? "person" : "people"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="h-2.5 w-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${occupancyBarColor}`}
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={checkInLoading || isPaused}
                  onClick={() => void handleLiveCheckIn("checkin")}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" /> CHECK IN (+{partySize})
                </button>
                <button
                  type="button"
                  disabled={
                    checkInLoading || isPaused || occupancyCount === 0
                  }
                  onClick={() => void handleLiveCheckIn("checkout")}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-white/30 text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <LogOut className="w-4 h-4" /> CHECK OUT (-{partySize})
                </button>
              </div>

              {checkInFeedback && (
                <p
                  role="status"
                  className={`text-xs font-mono px-3 py-2 border ${
                    checkInFeedback.type === "ok"
                      ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-200"
                      : "border-[var(--cg-coral)] bg-[var(--cg-crimson)]/50 text-[var(--cg-cream)]"
                  }`}
                >
                  {checkInFeedback.text}
                </p>
              )}

              {spaceCheckins.length > 0 && (
                <div className="pt-3 border-t border-white/15 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-[var(--cg-cream)]/65">
                    <Activity className="w-3 h-3" /> Recent Live Check-Ins
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {spaceCheckins.map((c) => (
                      <span
                        key={c.id}
                        className="px-2 py-1 text-[11px] font-mono bg-white/10 border border-white/10 text-[var(--cg-cream)]/90"
                      >
                        {c.action === "checkin" ? "+" : "-"}
                        {c.partySize} → {c.occupancyAfter}/{occupancyCap}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Overview */}
          <section className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--cg-ink)]">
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
                  Entry &amp; Pricing
                </span>
                <span className="font-medium text-[var(--cg-ink)]">
                  {space.pricing?.isFreeEntry
                    ? "Free Entry"
                    : space.entryPrice}
                </span>
              </div>
            </div>
          </section>

          {/* Amenities & Activities */}
          <section className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--cg-ink)] mb-3">
                FACILITIES &amp; AMENITIES
              </h2>
              <div className="flex flex-wrap gap-2">
                {space.amenities.map((a) => (
                  <span
                    key={a}
                    className="px-3 py-1 text-xs font-medium bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25"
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
                    className="px-3 py-1 text-xs font-mono bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border border-[var(--cg-teal)]/30"
                  >
                    {act}
                  </span>
                ))}
              </div>
            </div>

            {space.accessibilityHighlights.length > 0 && (
              <div className="pt-4 border-t border-[var(--cg-border)]">
                <h3 className="font-display text-xl text-[var(--cg-ink)] mb-2">
                  ACCESSIBILITY NOTES
                </h3>
                <ul className="list-disc pl-5 text-sm text-[var(--cg-muted)] space-y-1">
                  {space.accessibilityHighlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Parkability Section */}
          <section className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trees className="w-5 h-5 text-[var(--cg-teal)] shrink-0" />
                <h2 className="font-display text-2xl text-[var(--cg-ink)]">
                  PARKABILITY &amp; COMFORT ({parkabilitySignals.length})
                </h2>
              </div>
              <Link
                href={`/parkability?new=1&spaceId=${space.id}`}
                className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[var(--cg-teal)] text-[var(--cg-cream)] border border-[var(--cg-ink)] text-xs font-mono uppercase font-semibold hover:brightness-95 transition-[filter]"
              >
                <span>+ Add Observation</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            <p className="font-editorial italic text-sm text-[var(--cg-muted)]">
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
          <section className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[var(--cg-coral)] shrink-0" />
                <h2 className="font-display text-2xl text-[var(--cg-ink)]">
                  CIVICSIGNAL REPORTS ({civicSignals.length})
                </h2>
              </div>
              <Link
                href={`/civicsignal?new=1&spaceId=${space.id}`}
                className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] border border-[var(--cg-ink)] text-xs font-mono uppercase font-semibold hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors"
              >
                <span>+ Report Issue</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            <p className="font-editorial italic text-sm text-[var(--cg-muted)]">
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
        <aside className="lg:col-span-5 bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] shadow-[6px_6px_0px_rgba(17,17,17,0.12)] lg:sticky lg:top-6 min-w-0 overflow-hidden">
          <div className="relative bg-[var(--cg-crimson)] text-[var(--cg-cream)] p-5 border-b-2 border-[var(--cg-ink)] overflow-hidden">
            <TopographicPattern variant="crimson" />
            <div className="relative z-10">
              <span className="text-xs font-mono uppercase text-[var(--cg-coral)]">
                {space.accessType} ·{" "}
                {isPaidSpace
                  ? formatMoney(
                      space.pricing.baseSlotPrice || space.pricing.dayPassPrice,
                      space.pricing.currency
                    )
                  : "Free Entry"}
              </span>
              <h2 className="font-display text-3xl text-[var(--cg-cream)] mt-1 leading-[0.9]">
                {space.accessType === "Open Access"
                  ? "PLAN YOUR VISIT"
                  : space.accessType === "Reservable"
                    ? "BOOK A SLOT OR PASS"
                    : "REQUEST BOOKING"}
              </h2>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {space.isPartnerBooked ? (
              <div className="space-y-4">
                {space.bestTimeToVisit && (
                  <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/25 p-3.5 space-y-1">
                    <span className="block text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                      Best Time to Visit · Live Crowd
                    </span>
                    <p className="text-sm font-semibold text-[var(--cg-ink)]">
                      {space.bestTimeToVisit}
                    </p>
                    <p className="text-xs text-[var(--cg-teal)] font-mono">
                      {space.currentOccupancy}/{space.capacity} visitors
                      currently
                    </p>
                  </div>
                )}

                {space.vibeTags && space.vibeTags.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                      Vibe &amp; Setting
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {space.vibeTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-1 text-xs font-medium bg-[var(--cg-amber)]/20 border border-[var(--cg-amber)]/40 text-[var(--cg-ink)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                    Comfort Highlights
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {space.amenities.slice(0, 4).map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 text-[11px] bg-[var(--cg-cream)] border border-[var(--cg-border)]"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                {space.partnerLinks && space.partnerLinks.length > 0 && (
                  <div className="pt-2 space-y-2">
                    {space.partnerLinks.map((pl) => (
                      <a
                        key={pl.label}
                        href={pl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between w-full px-4 py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] border border-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
                      >
                        <span>{pl.label}</span>
                        <span className="group-hover:translate-x-1 transition-transform">
                          ↗
                        </span>
                      </a>
                    ))}
                    <p className="text-[11px] text-[var(--cg-muted)] leading-snug">
                      You’ll complete your table reservation on the partner
                      platform.
                    </p>
                  </div>
                )}
              </div>
            ) : confirmedBooking ? (
              <div className="bg-[var(--cg-cream)] border-2 border-[var(--cg-teal)] p-5 space-y-3">
                <div className="flex items-center gap-2 text-[var(--cg-teal)] font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    {confirmedBooking.status === "Pending"
                      ? "Request Submitted (Pending Operator Approval)"
                      : confirmedBooking.paymentStatus === "paid"
                        ? "Booking Confirmed & Paid"
                        : space.accessType === "Open Access"
                          ? "Visit Plan Saved (Open Access)"
                          : "Booking Confirmed"}
                  </span>
                </div>
                <p className="text-xs font-mono text-[var(--cg-ink)]">
                  Reference: <strong>{confirmedBooking.reference}</strong>
                </p>
                <p className="text-xs text-[var(--cg-muted)] font-mono">
                  {confirmedBooking.visitDate} · {confirmedBooking.startTime}–
                  {confirmedBooking.endTime} · {confirmedBooking.visitorCount}{" "}
                  visitors ({confirmedBooking.activity})
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Link
                    href="/visits"
                    className="group inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-sm tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
                  >
                    <span>VIEW IN MY VISITS</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirmedBooking(null)}
                    className="px-4 py-2 border border-[var(--cg-ink)]/30 bg-[var(--cg-surface)] text-xs font-mono uppercase cursor-pointer hover:border-[var(--cg-ink)]"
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
                      value={resolvedResourceId}
                      onChange={(e) => setSelectedResourceId(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)]/35 text-sm"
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
                      Time Slots for {visitDate}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeResourceSlots.map((sl) => {
                        const hasConflict = bookings.some(
                          (b) =>
                            b.resourceId === sl.resourceId &&
                            b.visitDate === visitDate &&
                            b.status !== "Cancelled" &&
                            b.status !== "Rejected" &&
                            !(
                              sl.endTime <= b.startTime ||
                              sl.startTime >= b.endTime
                            )
                        );
                        const disabled =
                          sl.status !== "Available" || hasConflict;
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
                            className={`px-2.5 py-2 text-xs font-mono border text-left transition-colors ${
                              disabled
                                ? "bg-black/5 text-[var(--cg-muted)] border-[var(--cg-border)] opacity-50 cursor-not-allowed line-through"
                                : selected
                                  ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)] cursor-pointer"
                                  : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/30 hover:border-[var(--cg-crimson)] cursor-pointer"
                            }`}
                          >
                            {sl.startTime}–{sl.endTime} ({slotLabel})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Pass Type selector for Paid Spaces */}
                {isPaidSpace && (hasPaidSlot || hasPaidDayPass) && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                      Pass / Reservation Option
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {hasPaidSlot && (
                        <button
                          type="button"
                          onClick={() => setPassType("slot")}
                          className={`p-2.5 text-left border-[1.5px] text-xs cursor-pointer transition-colors ${
                            effectivePassType === "slot"
                              ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                              : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25"
                          }`}
                        >
                          <span className="block font-mono uppercase text-[10px] opacity-75">
                            Facility Slot
                          </span>
                          <span className="font-bold">
                            {formatMoney(
                              space.pricing.baseSlotPrice,
                              space.pricing.currency
                            )}
                          </span>
                        </button>
                      )}
                      {hasPaidDayPass && (
                        <button
                          type="button"
                          onClick={() => setPassType("day_pass")}
                          className={`p-2.5 text-left border-[1.5px] text-xs cursor-pointer transition-colors ${
                            effectivePassType === "day_pass"
                              ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                              : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25"
                          }`}
                        >
                          <span className="block font-mono uppercase text-[10px] opacity-75">
                            Visitor Day Pass
                          </span>
                          <span className="font-bold">
                            {formatMoney(
                              space.pricing.dayPassPrice,
                              space.pricing.currency
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                    {activeVisitorPlan && (
                      <p className="text-[11px] font-mono text-[var(--cg-teal)]">
                        {activeVisitorPlan.name} active:{" "}
                        {effectivePassType === "day_pass" &&
                        (activeVisitorSub?.remainingDayPasses ?? 0) > 0
                          ? `${activeVisitorSub?.remainingDayPasses} complimentary day passes remaining`
                          : `${activeVisitorPlan.discountPct}% member discount applies at checkout`}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <Calendar className="w-3.5 h-3.5" /> Date
                    </label>
                    <input
                      type="date"
                      min={todayStr}
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <Users className="w-3.5 h-3.5" /> Visitors (max{" "}
                      {maxCapacity})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={maxCapacity}
                      value={visitorCount}
                      onChange={(e) =>
                        setVisitorCount(
                          Math.min(
                            maxCapacity,
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        )
                      }
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm font-mono"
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
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm font-mono"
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
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-[var(--cg-muted)]">
                    Purpose / Activity
                  </label>
                  <select
                    value={resolvedActivity}
                    onChange={(e) =>
                      setActivity(e.target.value as ActivityCategory)
                    }
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm"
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
                    placeholder={
                      user?.name || "Your name (optional for open visit)"
                    }
                    className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm"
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
                      placeholder={
                        user?.email || "Required for operator follow-up"
                      }
                      className="w-full px-3 py-2 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-sm"
                    />
                  </div>
                )}

                {bookingError && (
                  <p
                    role="alert"
                    className="text-xs text-[var(--cg-crimson)] font-medium bg-[var(--cg-crimson)]/10 p-2.5 border border-[var(--cg-crimson)]"
                  >
                    {bookingError}
                  </p>
                )}

                {!showConfirm ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={isPaused}
                      onClick={handleReviewClick}
                      className="group w-full py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] font-display text-xl tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isPaidSpace && space.accessType === "Reservable" ? (
                        <>
                          <CreditCard className="w-5 h-5" />
                          <span>PROCEED TO CHECKOUT</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                        </>
                      ) : (
                        <>
                          <span>
                            REVIEW{" "}
                            {space.accessType === "Open Access"
                              ? "VISIT"
                              : "BOOKING"}
                          </span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                        </>
                      )}
                    </button>
                    {isPaidSpace && space.accessType === "Request Based" && (
                      <button
                        type="button"
                        disabled={isPaused}
                        onClick={() => {
                          if (validateBookingDraft()) setCheckoutOpen(true);
                        }}
                        className="w-full py-2.5 border-[1.5px] border-[var(--cg-ink)] text-[var(--cg-ink)] font-display text-base tracking-wide hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer"
                      >
                        PRE-PAY &amp; SUBMIT REQUEST
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bg-[var(--cg-cream)] border-2 border-[var(--cg-ink)] p-4 space-y-3">
                    <p className="text-xs font-mono uppercase text-[var(--cg-crimson)]">
                      Confirm{" "}
                      {space.accessType === "Open Access"
                        ? "Visit Plan"
                        : space.accessType === "Request Based"
                          ? "Booking Request"
                          : "Reservation"}
                    </p>
                    <p className="text-xs font-mono text-[var(--cg-ink)]">
                      {visitDate} · {startTime}–{endTime} · {visitorCount}{" "}
                      visitors · {resolvedActivity}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={submittingBooking}
                        onClick={() => void handleConfirmBooking()}
                        className="flex-1 py-2 bg-[var(--cg-coral)] text-[var(--cg-ink)] border border-[var(--cg-ink)] font-display text-base tracking-wide hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {submittingBooking ? "SAVING..." : "CONFIRM"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowConfirm(false)}
                        className="px-4 py-2 border border-[var(--cg-ink)]/35 bg-[var(--cg-surface)] text-xs font-mono uppercase cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Paid Booking / Day Pass Checkout Modal */}
      {checkoutOpen && (
        <CheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          mode="booking"
          bookingDraft={{
            space,
            resource: selectedResource,
            visitDate,
            startTime,
            endTime,
            visitorCount: Math.min(maxCapacity, visitorCount),
            activity: resolvedActivity,
            visitorName: resolvedVisitorName || "Guest Visitor",
            contact: visitorContact.trim() || undefined,
            passType: effectivePassType,
          }}
          onSuccess={(res) => {
            if (res.booking) {
              setConfirmedBooking(res.booking);
            }
          }}
        />
      )}
    </div>
  );
}
