"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  DollarSign,
  Edit3,
  Loader2,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trees,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { TopographicPattern } from "@/components/TopographicPattern";
import { formatMoney } from "@/lib/plansData";
import {
  ACTIVITY_CATEGORIES,
  AccessType,
  ActivityCategory,
  Booking,
  CommunitySignal,
  FACILITY_OPTIONS,
  FacilityOption,
  OpenSpace,
  SPACE_CATEGORIES,
  SessionUser,
  SignalStatus,
  SpaceCategory,
  Transaction,
} from "@/lib/types";

interface OperatorAnalytics {
  grossRevenueUsd: number;
  platformFeesUsd: number;
  netRevenueUsd: number;
  revenueByCurrency: Record<
    string,
    { gross: number; fees: number; net: number; grossUsd: number }
  >;
  totalBookings: number;
  pendingCount: number;
  confirmedCount: number;
  liveOccupancyTotal: number;
  totalCapacity: number;
}

interface OperatorOverviewData {
  ownedSpaces: OpenSpace[];
  claimableSpaces: OpenSpace[];
  bookings: Booking[];
  transactions: Transaction[];
  analytics: OperatorAnalytics;
}

const CURRENCIES = ["USD", "INR", "GBP", "SGD", "JPY", "EUR", "AUD"] as const;
const ACCENT_PALETTE = [
  "#7A0404",
  "#457B8C",
  "#2D6A4F",
  "#F2542D",
  "#9E6B1E",
] as const;

export default function OperatorPortalPage() {
  const {
    user,
    signals,
    setAuthUser,
    refreshAll,
    updateSignalLocal,
  } = useSignals();

  const [overviewState, setOverviewState] = useState<OperatorOverviewData | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Onboarding state (for signed-in "user")
  const [orgName, setOrgName] = useState("");
  const [onboarding, setOnboarding] = useState(false);

  // Create Space form state
  const [showCreate, setShowCreate] = useState(false);
  const [creatingSpace, setCreatingSpace] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<SpaceCategory>(
    SPACE_CATEGORIES[0]
  );
  const [refCode, setRefCode] = useState("");
  const [refStatus, setRefStatus] = useState<string | null>(null);
  const [refLoading, setRefLoading] = useState(false);
  const [newCity, setNewCity] = useState("Pune");
  const [newCountry, setNewCountry] = useState("India");
  const [newLocality, setNewLocality] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newLat, setNewLat] = useState("18.5204");
  const [newLng, setNewLng] = useState("73.8567");
  const [newCapacity, setNewCapacity] = useState("120");
  const [newHours, setNewHours] = useState("06:00 – 20:00");
  const [newAccessType, setNewAccessType] =
    useState<AccessType>("Reservable");
  const [newCurrency, setNewCurrency] = useState<string>("USD");
  const [newIsFree, setNewIsFree] = useState(false);
  const [newSlotPrice, setNewSlotPrice] = useState("25");
  const [newDayPassPrice, setNewDayPassPrice] = useState("12");
  const [newAccent, setNewAccent] = useState<string>(ACCENT_PALETTE[1]);
  const [newAmenities, setNewAmenities] = useState<FacilityOption[]>([
    "Seating",
    "Shade",
    "Drinking Water",
  ]);
  const [newActivities, setNewActivities] = useState<ActivityCategory[]>([
    "Walking",
    "Community Events",
  ]);
  const [newDesc, setNewDesc] = useState("");

  // Edit Space state
  const [editingSpace, setEditingSpace] = useState<OpenSpace | null>(null);
  const [editCapacity, setEditCapacity] = useState("100");
  const [editHours, setEditHours] = useState("");
  const [editAccessType, setEditAccessType] =
    useState<AccessType>("Reservable");
  const [editIsFree, setEditIsFree] = useState(false);
  const [editSlotPrice, setEditSlotPrice] = useState("0");
  const [editDayPassPrice, setEditDayPassPrice] = useState("0");
  const [editCurrency, setEditCurrency] = useState("USD");
  const [editDesc, setEditDesc] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Booking & Signal actions
  const [bookingFilter, setBookingFilter] = useState<
    "Pending" | "Confirmed" | "All"
  >("All");
  const [noteByBooking, setNoteByBooking] = useState<Record<string, string>>(
    {}
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAuthorized = user?.role === "operator" || user?.role === "admin";
  const overview = isAuthorized ? overviewState : null;

  const fetchOverview = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    setPageError(null);
    try {
      const res = await fetch("/api/operator/overview", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as OperatorOverviewData & {
        error?: string;
      };
      if (!res.ok) {
        setPageError(data.error || "Unable to load operator overview.");
        return;
      }
      setOverviewState(data);
    } catch {
      setPageError("Network error loading operator dashboard.");
    } finally {
      setLoading(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;
    let cancelled = false;
    fetch("/api/operator/overview", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as OperatorOverviewData & {
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setPageError(data.error || "Unable to load operator overview.");
          return;
        }
        setOverviewState(data);
        setPageError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setPageError("Network error loading operator dashboard.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthorized, user?.id]);

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboarding(true);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch("/api/operator/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationName: orgName.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: SessionUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setPageError(data.error || "Could not complete operator onboarding.");
        return;
      }
      setAuthUser(data.user);
      await refreshAll();
      setActionMessage(
        `Welcome to the Operator Portal, ${data.user.organizationName || data.user.name}!`
      );
    } catch {
      setPageError("Network error during operator onboarding.");
    } finally {
      setOnboarding(false);
    }
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSpace(true);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch("/api/operator/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          category: newCategory,
          city: newCity.trim(),
          country: newCountry.trim() || undefined,
          locality: newLocality.trim(),
          address: newAddress.trim(),
          coordinates: {
            lat: Number(newLat) || 0,
            lng: Number(newLng) || 0,
          },
          capacity: Math.max(10, Number(newCapacity) || 100),
          openingHours: newHours.trim() || "06:00 – 20:00",
          accessType: newAccessType,
          pricing: {
            currency: newCurrency,
            baseSlotPrice: newIsFree ? 0 : Math.max(0, Number(newSlotPrice) || 0),
            dayPassPrice: newIsFree
              ? 0
              : Math.max(0, Number(newDayPassPrice) || 0),
            isFreeEntry: newIsFree,
          },
          amenities: newAmenities,
          activities: newActivities,
          description: newDesc.trim(),
          accentColor: newAccent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        space?: OpenSpace;
        error?: string;
      };
      if (!res.ok || !data.space) {
        setPageError(data.error || "Unable to create space listing.");
        return;
      }
      setShowCreate(false);
      setNewName("");
      setNewLocality("");
      setNewAddress("");
      setNewDesc("");
      setActionMessage(`Created listing "${data.space.name}".`);
      await Promise.all([fetchOverview(), refreshAll()]);
    } catch {
      setPageError("Network error creating space.");
    } finally {
      setCreatingSpace(false);
    }
  };

  const openEditSpace = (sp: OpenSpace) => {
    setEditingSpace(sp);
    setEditCapacity(String(sp.capacity));
    setEditHours(sp.openingHours);
    setEditAccessType(sp.accessType);
    setEditIsFree(sp.pricing?.isFreeEntry ?? false);
    setEditSlotPrice(String(sp.pricing?.baseSlotPrice ?? 0));
    setEditDayPassPrice(String(sp.pricing?.dayPassPrice ?? 0));
    setEditCurrency(sp.pricing?.currency || "USD");
    setEditDesc(sp.description);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpace) return;
    setSavingEdit(true);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/operator/spaces/${encodeURIComponent(editingSpace.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            capacity: Math.max(5, Number(editCapacity) || editingSpace.capacity),
            openingHours: editHours.trim(),
            accessType: editAccessType,
            description: editDesc.trim(),
            pricing: {
              currency: editCurrency,
              baseSlotPrice: editIsFree
                ? 0
                : Math.max(0, Number(editSlotPrice) || 0),
              dayPassPrice: editIsFree
                ? 0
                : Math.max(0, Number(editDayPassPrice) || 0),
              isFreeEntry: editIsFree,
            },
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        space?: OpenSpace;
        error?: string;
      };
      if (!res.ok || !data.space) {
        setPageError(data.error || "Unable to update space.");
        return;
      }
      setEditingSpace(null);
      setActionMessage(`Updated "${data.space.name}".`);
      await Promise.all([fetchOverview(), refreshAll()]);
    } catch {
      setPageError("Network error updating space.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePause = async (sp: OpenSpace) => {
    const nextStatus = sp.listingStatus === "paused" ? "active" : "paused";
    setBusyId(sp.id);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/operator/spaces/${encodeURIComponent(sp.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listingStatus: nextStatus }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPageError(data.error || "Failed to update listing status.");
        return;
      }
      setActionMessage(
        `${sp.name} is now ${nextStatus === "paused" ? "paused" : "active"}.`
      );
      await Promise.all([fetchOverview(), refreshAll()]);
    } catch {
      setPageError("Network error toggling listing status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimSpace = async (spaceId: string) => {
    setBusyId(spaceId);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/operator/spaces/${encodeURIComponent(spaceId)}/claim`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        space?: OpenSpace;
        error?: string;
      };
      if (!res.ok || !data.space) {
        setPageError(data.error || "Unable to claim space.");
        return;
      }
      setActionMessage(`Claimed "${data.space.name}" under your operator account.`);
      await Promise.all([fetchOverview(), refreshAll()]);
    } catch {
      setPageError("Network error claiming space.");
    } finally {
      setBusyId(null);
    }
  };

  const handleBookingAction = async (
    bookingId: string,
    action: "approve" | "reject" | "complete"
  ) => {
    setBusyId(bookingId);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/operator/bookings/${encodeURIComponent(bookingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            operatorNote: noteByBooking[bookingId]?.trim() || undefined,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        booking?: Booking;
        error?: string;
      };
      if (!res.ok || !data.booking) {
        setPageError(data.error || `Failed to ${action} booking.`);
        return;
      }
      setActionMessage(
        `Booking ${data.booking.reference} marked ${data.booking.status}${
          data.booking.paymentStatus === "refunded" ? " (auto-refunded)" : ""
        }.`
      );
      await Promise.all([fetchOverview(), refreshAll()]);
    } catch {
      setPageError("Network error updating booking.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSignalTriage = async (signalId: string, status: SignalStatus) => {
    setBusyId(signalId);
    setPageError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/signals/${encodeURIComponent(signalId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        signal?: CommunitySignal;
        error?: string;
      };
      if (!res.ok || !data.signal) {
        setPageError(data.error || "Unable to update signal status.");
        return;
      }
      updateSignalLocal(data.signal);
      setActionMessage(`Signal "${data.signal.title}" set to ${status}.`);
    } catch {
      setPageError("Network error triaging signal.");
    } finally {
      setBusyId(null);
    }
  };

  const ownedSpaceIds = useMemo(
    () => new Set((overview?.ownedSpaces || []).map((s) => s.id)),
    [overview?.ownedSpaces]
  );

  const relevantSignals = useMemo(() => {
    if (!overview) return [];
    const matching = signals.filter(
      (s) => s.spaceId && ownedSpaceIds.has(s.spaceId)
    );
    return matching.length > 0 ? matching : signals.slice(0, 8);
  }, [overview, signals, ownedSpaceIds]);

  const filteredBookings = useMemo(() => {
    const list = overview?.bookings ?? [];
    if (bookingFilter === "All") return list;
    return list.filter((b) => b.status === bookingFilter);
  }, [overview?.bookings, bookingFilter]);

  const toggleAmenity = (item: FacilityOption) => {
    setNewAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const toggleActivity = (item: ActivityCategory) => {
    setNewActivities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Crimson Editorial Hero */}
      <section className="relative overflow-hidden bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-12 border-b-2 border-[var(--cg-ink)]">
        <TopographicPattern variant="crimson" />
        <div className="relative z-10 max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[var(--cg-amber)]">
              <Building2 className="w-4 h-4" aria-hidden="true" />
              Host &amp; Municipal Operator SaaS
            </div>
            <h1 className="font-display text-[clamp(2.5rem,7.2vw,5.25rem)] leading-[0.86]">
              OPERATOR PORTAL
            </h1>
            <p className="font-editorial italic text-lg text-[var(--cg-cream)]/90 max-w-2xl">
              Manage public-space listings, live visitor capacity, booking
              approvals, civic signal triage, and multi-currency revenue.
            </p>
          </div>

          {isAuthorized && (
            <div className="flex flex-wrap gap-3 items-center w-full lg:w-auto">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const code = refCode.trim().toUpperCase();
                  if (!code) return;
                  const match = (overview?.bookings ?? []).find(
                    (b) => b.reference.toUpperCase() === code && b.status === "Confirmed"
                  );
                  if (!match) {
                    setRefStatus(`No confirmed booking found for ${code}.`);
                    return;
                  }
                  setRefLoading(true);
                  setRefStatus(null);
                  try {
                    const res = await fetch(
                      `/api/spaces/${encodeURIComponent(match.spaceId)}/checkin`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          partySize: match.visitorCount,
                          action: "checkin",
                        }),
                      }
                    );
                    const data = await res.json();
                    if (!res.ok) {
                      setRefStatus(data?.error ?? "Check-in failed.");
                    } else {
                      setRefStatus(
                        `Checked in ${code} (${match.visitorCount} visitors). Live occupancy: ${data.space?.currentOccupancy ?? "?"}/${data.space?.capacity ?? "?"}`
                      );
                      setRefCode("");
                      void fetchOverview();
                    }
                  } catch {
                    setRefStatus("Network error during check-in.");
                  } finally {
                    setRefLoading(false);
                  }
                }}
                className="flex items-center gap-2 bg-black/30 px-3 py-1.5 border border-white/25 w-full sm:w-auto min-w-0"
              >
                <input
                  type="text"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value)}
                  placeholder="Check in Ref (CG-XXXXX)"
                  aria-label="Check in by booking reference"
                  className="bg-transparent text-xs font-mono text-[var(--cg-cream)] placeholder:text-white/50 outline-none flex-1 min-w-0 sm:w-40"
                />
                <button
                  type="submit"
                  disabled={refLoading}
                  className="px-2.5 py-1 bg-[var(--cg-amber)] text-[var(--cg-ink)] text-xs font-mono uppercase font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {refLoading ? "..." : "Check In"}
                </button>
              </form>
              {refStatus && (
                <span className="text-xs font-mono text-[var(--cg-amber)]">
                  {refStatus}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowCreate((prev) => !prev)}
                className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] border-2 border-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {showCreate ? "CLOSE LISTING FORM" : "NEW SPACE LISTING"}
                </span>
                {!showCreate && (
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                )}
              </button>
              <button
                type="button"
                onClick={fetchOverview}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--cg-cream)]/40 text-xs font-mono uppercase tracking-wider hover:bg-black/25 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-8">
        {pageError && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pageError}</span>
          </div>
        )}

        {actionMessage && (
          <div className="bg-[var(--cg-surface)] border-2 border-[#2D6A4F] px-4 py-3 text-sm text-[#2D6A4F] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {/* State 1: Unauthenticated */}
        {!user && (
          <section className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 max-w-2xl space-y-5">
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
              Authentication Required
            </div>
            <h2 className="font-display text-4xl text-[var(--cg-ink)]">
              SIGN IN TO ACCESS HOST OPERATIONS
            </h2>
            <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
              Sign in or register an Operator account to create or claim spaces,
              approve reservation requests, and view multi-currency revenue
              analytics.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/profile?redirect=/operator"
                className="group inline-flex items-center gap-2 px-6 py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors"
              >
                <span>SIGN IN OR REGISTER</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/pricing?audience=operator"
                className="px-5 py-3 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] inline-flex items-center"
              >
                View Operator Tiers
              </Link>
            </div>
          </section>
        )}

        {/* State 2: Signed-in Visitor -> Operator Onboarding */}
        {user && !isAuthorized && (
          <section className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--cg-teal)]">
              <Sparkles className="w-4 h-4" />
              Host Onboarding · Instant Upgrade
            </div>
            <h2 className="font-display text-4xl text-[var(--cg-ink)]">
              UPGRADE TO AN OPERATOR ACCOUNT
            </h2>
            <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
              Signed in as <strong>{user.name}</strong> ({user.email}). Enter
              your organization, park trust, or venue group name to activate
              Operator Starter (up to 2 listings, live occupancy &amp; booking
              approvals).
            </p>

            <form onSubmit={handleOnboard} className="space-y-4">
              <div>
                <label
                  htmlFor="onboard-org"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Organization / Trust Name *
                </label>
                <input
                  id="onboard-org"
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g., Riverside Commons Conservancy"
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={onboarding}
                  className="group inline-flex items-center gap-2 px-6 py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] cursor-pointer disabled:opacity-60"
                >
                  {onboarding && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>ACTIVATE OPERATOR PORTAL</span>
                  {!onboarding && (
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  )}
                </button>
                <Link
                  href="/pricing?audience=operator"
                  className="px-5 py-3 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] inline-flex items-center"
                >
                  Compare Host Tiers
                </Link>
              </div>
            </form>
          </section>
        )}

        {/* State 3: Full Operator / Admin Dashboard */}
        {isAuthorized && (
          <>
            {/* Analytics KPIs */}
            {overview && (
              <section className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 min-w-0">
                    <div className="flex items-center justify-between text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <span>Gross Revenue</span>
                      <DollarSign className="w-4 h-4 text-[var(--cg-crimson)]" />
                    </div>
                    <div className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)] mt-2 truncate">
                      ${overview.analytics.grossRevenueUsd.toFixed(2)}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--cg-muted)] mt-1">
                      USD Normalized
                    </div>
                  </div>

                  <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 min-w-0">
                    <div className="flex items-center justify-between text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <span>Net Payout</span>
                      <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
                    </div>
                    <div className="font-display text-3xl sm:text-4xl text-[#2D6A4F] mt-2 truncate">
                      ${overview.analytics.netRevenueUsd.toFixed(2)}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--cg-muted)] mt-1">
                      Platform Fees: $
                      {overview.analytics.platformFeesUsd.toFixed(2)}
                    </div>
                  </div>

                  <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 min-w-0">
                    <div className="flex items-center justify-between text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <span>Live Occupancy</span>
                      <Activity className="w-4 h-4 text-[var(--cg-teal)]" />
                    </div>
                    <div className="font-display text-3xl sm:text-4xl text-[var(--cg-teal)] mt-2 truncate">
                      {overview.analytics.liveOccupancyTotal}
                      <span className="text-xl text-[var(--cg-muted)]">
                        /{overview.analytics.totalCapacity}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--cg-muted)] mt-1">
                      Across {overview.ownedSpaces.length} owned space
                      {overview.ownedSpaces.length === 1 ? "" : "s"}
                    </div>
                  </div>

                  <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 min-w-0">
                    <div className="flex items-center justify-between text-xs font-mono uppercase text-[var(--cg-muted)]">
                      <span>Bookings Queue</span>
                      <Users className="w-4 h-4 text-[var(--cg-amber)]" />
                    </div>
                    <div className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)] mt-2">
                      {overview.analytics.pendingCount}
                      <span className="text-lg font-mono text-[var(--cg-muted)] ml-2">
                        pending
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--cg-muted)] mt-1">
                      {overview.analytics.confirmedCount} confirmed ·{" "}
                      {overview.analytics.totalBookings} total
                    </div>
                  </div>
                </div>

                {Object.keys(overview.analytics.revenueByCurrency).length >
                  0 && (
                  <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] px-4 py-3 overflow-x-auto">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                        Local Currency Breakdown:
                      </span>
                      {Object.entries(overview.analytics.revenueByCurrency).map(
                        ([cur, amt]) => (
                          <span
                            key={cur}
                            className="px-2.5 py-1 bg-[var(--cg-cream)] border border-[var(--cg-border)] font-mono font-semibold text-[var(--cg-ink)]"
                          >
                            {cur}: {formatMoney(amt.gross, cur)} (Net{" "}
                            {formatMoney(amt.net, cur)} · Fees{" "}
                            {formatMoney(amt.fees, cur)})
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Create New Space Form */}
            {showCreate && (
              <section className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between border-b border-[var(--cg-border)] pb-3">
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
                      Publish New Open Space
                    </span>
                    <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                      CREATE SPACE LISTING
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    aria-label="Close create space form"
                    className="p-2 hover:bg-[var(--cg-cream)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreateSpace} className="space-y-5">
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Space Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g., Riverside Sculpture Lawn"
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Category *
                      </label>
                      <select
                        value={newCategory}
                        onChange={(e) =>
                          setNewCategory(e.target.value as SpaceCategory)
                        }
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      >
                        {SPACE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Access Type *
                      </label>
                      <select
                        value={newAccessType}
                        onChange={(e) =>
                          setNewAccessType(e.target.value as AccessType)
                        }
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      >
                        <option value="Open Access">Open Access</option>
                        <option value="Reservable">Reservable</option>
                        <option value="Request Based">Request Based</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        value={newCountry}
                        onChange={(e) => setNewCountry(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Locality *
                      </label>
                      <input
                        type="text"
                        required
                        value={newLocality}
                        onChange={(e) => setNewLocality(e.target.value)}
                        placeholder="e.g., Koregaon Park"
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Opening Hours *
                      </label>
                      <input
                        type="text"
                        required
                        value={newHours}
                        onChange={(e) => setNewHours(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Street Address *
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddress}
                        onChange={(e) => setNewAddress(e.target.value)}
                        placeholder="Full street address"
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Latitude *
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        required
                        value={newLat}
                        onChange={(e) => setNewLat(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Longitude *
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        required
                        value={newLng}
                        onChange={(e) => setNewLng(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* Pricing & Capacity */}
                  <div className="bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Max Capacity *
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={5000}
                        required
                        value={newCapacity}
                        onChange={(e) => setNewCapacity(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Currency
                      </label>
                      <select
                        value={newCurrency}
                        onChange={(e) => setNewCurrency(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 text-sm"
                      >
                        {CURRENCIES.map((cur) => (
                          <option key={cur} value={cur}>
                            {cur}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Slot Price
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={newIsFree}
                        value={newIsFree ? "0" : newSlotPrice}
                        onChange={(e) => setNewSlotPrice(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 text-sm disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Day Pass Price
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={newIsFree}
                        value={newIsFree ? "0" : newDayPassPrice}
                        onChange={(e) => setNewDayPassPrice(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 text-sm disabled:opacity-50"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-mono uppercase text-[var(--cg-ink)] py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newIsFree}
                        onChange={(e) => setNewIsFree(e.target.checked)}
                      />
                      Free Entry
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                      Description *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="Describe layout, shade, gathering zones, and visitor guidance..."
                      className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5">
                        Amenities
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {FACILITY_OPTIONS.map((item) => {
                          const active = newAmenities.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleAmenity(item)}
                              className={`px-2.5 py-1 text-xs border cursor-pointer ${
                                active
                                  ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                                  : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)]"
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5">
                        Activities
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ACTIVITY_CATEGORIES.map((item) => {
                          const active = newActivities.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleActivity(item)}
                              className={`px-2.5 py-1 text-xs border cursor-pointer ${
                                active
                                  ? "bg-[var(--cg-teal)] text-[var(--cg-cream)] border-[var(--cg-teal)]"
                                  : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)]"
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-4 pt-2 border-t border-[var(--cg-border)]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono uppercase text-[var(--cg-muted)]">
                        Editorial Header Color:
                      </span>
                      {ACCENT_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNewAccent(hex)}
                          aria-label={`Select color ${hex}`}
                          className={`w-6 h-6 border-2 cursor-pointer ${
                            newAccent === hex
                              ? "border-[var(--cg-ink)] scale-110"
                              : "border-transparent"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={creatingSpace}
                      className="group inline-flex items-center gap-2 px-6 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] cursor-pointer disabled:opacity-60"
                    >
                      {creatingSpace && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      <span>PUBLISH SPACE LISTING</span>
                      {!creatingSpace && (
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      )}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Edit Space Modal */}
            {editingSpace && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--cg-ink)]/60 p-4"
                role="dialog"
                aria-modal="true"
                onClick={() => setEditingSpace(null)}
              >
                <form
                  onSubmit={handleSaveEdit}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xl bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between border-b border-[var(--cg-border)] pb-3">
                    <h3 className="font-display text-2xl text-[var(--cg-ink)]">
                      EDIT: {editingSpace.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingSpace(null)}
                      className="p-1.5 hover:bg-[var(--cg-cream)] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Capacity
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={5000}
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Access Type
                      </label>
                      <select
                        value={editAccessType}
                        onChange={(e) =>
                          setEditAccessType(e.target.value as AccessType)
                        }
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                      >
                        <option value="Open Access">Open Access</option>
                        <option value="Reservable">Reservable</option>
                        <option value="Request Based">Request Based</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                      Opening Hours
                    </label>
                    <input
                      type="text"
                      value={editHours}
                      onChange={(e) => setEditHours(e.target.value)}
                      className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end bg-[var(--cg-cream)] border border-[var(--cg-border)] p-3">
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Currency
                      </label>
                      <select
                        value={editCurrency}
                        onChange={(e) => setEditCurrency(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-1.5 text-sm"
                      >
                        {CURRENCIES.map((cur) => (
                          <option key={cur} value={cur}>
                            {cur}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Slot Price
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={editIsFree}
                        value={editIsFree ? "0" : editSlotPrice}
                        onChange={(e) => setEditSlotPrice(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-1.5 text-sm disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
                        Day Pass
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={editIsFree}
                        value={editIsFree ? "0" : editDayPassPrice}
                        onChange={(e) => setEditDayPassPrice(e.target.value)}
                        className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2 py-1.5 text-sm disabled:opacity-50"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-mono uppercase py-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editIsFree}
                        onChange={(e) => setEditIsFree(e.target.checked)}
                      />
                      Free
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2 border-t border-[var(--cg-border)]">
                    <button
                      type="button"
                      onClick={() => setEditingSpace(null)}
                      className="px-4 py-2 border border-[var(--cg-border)] text-xs font-mono uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="inline-flex items-center gap-2 px-5 py-2 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-base tracking-wide cursor-pointer disabled:opacity-60"
                    >
                      {savingEdit && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      SAVE CHANGES
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Owned Spaces Management */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                  YOUR MANAGED SPACES ({overview?.ownedSpaces.length ?? 0})
                </h2>
                <Link
                  href="/pricing?audience=operator"
                  className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)] underline"
                >
                  Listing Limits &amp; Fee Tiers
                </Link>
              </div>

              {!overview || overview.ownedSpaces.length === 0 ? (
                <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 space-y-3">
                  <p className="text-sm text-[var(--cg-muted)]">
                    You don&apos;t own any space listings yet. Create a new
                    space above or claim one of the unowned catalogue spaces
                    below to manage its bookings and pricing.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-5">
                  {overview.ownedSpaces.map((sp) => {
                    const pct = sp.capacity
                      ? Math.min(
                          100,
                          Math.round((sp.currentOccupancy / sp.capacity) * 100)
                        )
                      : 0;
                    const isPaused = sp.listingStatus === "paused";
                    return (
                      <article
                        key={sp.id}
                        className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 space-y-4 min-w-0"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                                {sp.city} · {sp.accessType}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[10px] font-mono uppercase border ${
                                  isPaused
                                    ? "bg-[var(--cg-amber)]/20 text-[var(--cg-ink)] border-[var(--cg-amber)]"
                                    : "bg-[#2D6A4F]/15 text-[#2D6A4F] border-[#2D6A4F]/30"
                                }`}
                              >
                                {isPaused ? "Paused" : "Active"}
                              </span>
                            </div>
                            <Link
                              href={`/spaces/${sp.id}`}
                              className="font-display text-2xl text-[var(--cg-ink)] hover:text-[var(--cg-crimson)] mt-1 block"
                            >
                              {sp.name}
                            </Link>
                            <p className="text-xs text-[var(--cg-muted)]">
                              {sp.entryPrice} · {sp.openingHours}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-mono">
                            <span className="text-[var(--cg-muted)]">
                              Occupancy
                            </span>
                            <span>
                              {sp.currentOccupancy} / {sp.capacity} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-[var(--cg-cream)] border border-[var(--cg-border)]">
                            <div
                              className="h-full bg-[var(--cg-teal)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--cg-border)]">
                          <button
                            type="button"
                            onClick={() => openEditSpace(sp)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--cg-border)] bg-[var(--cg-cream)] text-xs font-mono uppercase hover:border-[var(--cg-crimson)] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === sp.id}
                            onClick={() => handleTogglePause(sp)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--cg-border)] bg-[var(--cg-cream)] text-xs font-mono uppercase hover:border-[var(--cg-crimson)] cursor-pointer disabled:opacity-50"
                          >
                            {isPaused ? (
                              <>
                                <PlayCircle className="w-3.5 h-3.5 text-[#2D6A4F]" />{" "}
                                Activate
                              </>
                            ) : (
                              <>
                                <PauseCircle className="w-3.5 h-3.5 text-[var(--cg-amber)]" />{" "}
                                Pause
                              </>
                            )}
                          </button>
                          <Link
                            href={`/spaces/${sp.id}`}
                            className="ml-auto text-xs font-mono uppercase text-[var(--cg-crimson)] underline self-center"
                          >
                            View Public Page
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Booking Approval Queue */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                  BOOKING APPROVAL QUEUE ({filteredBookings.length})
                </h2>
                <div className="inline-flex border border-[var(--cg-border)] bg-[var(--cg-surface)] p-0.5">
                  {(["All", "Pending", "Confirmed"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setBookingFilter(tab)}
                      className={`px-3 py-1.5 text-xs font-mono uppercase cursor-pointer ${
                        bookingFilter === tab
                          ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                          : "text-[var(--cg-ink)]"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 text-sm text-[var(--cg-muted)]">
                  No bookings in this view for your managed spaces yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredBookings.map((bk) => {
                    const spaceMatch = overview?.ownedSpaces.find(
                      (s) => s.id === bk.spaceId
                    );
                    return (
                      <div
                        key={bk.id}
                        className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[var(--cg-ink)]">
                              {bk.reference}
                            </span>
                            <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[var(--cg-cream)] border border-[var(--cg-border)]">
                              {bk.status}
                            </span>
                            {bk.paymentStatus && (
                              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[var(--cg-teal)]/15 text-[var(--cg-teal)]">
                                {bk.paymentStatus}
                                {typeof bk.amountPaid === "number" &&
                                bk.amountPaid > 0
                                  ? ` · ${formatMoney(bk.amountPaid, bk.currency || "USD")}`
                                  : ""}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-[var(--cg-ink)]">
                            {spaceMatch?.name || bk.spaceId} · {bk.visitDate} (
                            {bk.startTime}–{bk.endTime})
                          </div>
                          <div className="text-xs text-[var(--cg-muted)]">
                            Visitor: {bk.visitorDetails.name}
                            {bk.visitorDetails.contact
                              ? ` (${bk.visitorDetails.contact})`
                              : ""}{" "}
                            · {bk.visitorCount} guests · {bk.activity}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(bk.status === "Pending" ||
                            bk.status === "Confirmed") && (
                            <input
                              type="text"
                              placeholder="Optional operator note..."
                              value={noteByBooking[bk.id] ?? ""}
                              onChange={(e) =>
                                setNoteByBooking((prev) => ({
                                  ...prev,
                                  [bk.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 border border-[var(--cg-border)] bg-[var(--cg-cream)] text-xs w-full sm:w-48"
                            />
                          )}
                          {bk.status === "Pending" && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === bk.id}
                                onClick={() =>
                                  handleBookingAction(bk.id, "approve")
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#2D6A4F] text-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === bk.id}
                                onClick={() =>
                                  handleBookingAction(bk.id, "reject")
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reject
                              </button>
                            </>
                          )}
                          {bk.status === "Confirmed" && (
                            <button
                              type="button"
                              disabled={busyId === bk.id}
                              onClick={() =>
                                handleBookingAction(bk.id, "complete")
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Mark
                              Completed
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Claim Demo Spaces */}
            {overview && overview.claimableSpaces.length > 0 && (
              <section className="space-y-4">
                <div>
                  <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                    CLAIM UNOWNED CATALOGUE SPACES
                  </h2>
                  <p className="text-xs text-[var(--cg-muted)]">
                    Take ownership of an unowned venue to manage its pricing,
                    availability, and booking approvals.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {overview.claimableSpaces.slice(0, 9).map((sp) => (
                    <div
                      key={sp.id}
                      className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                          {sp.city} · {sp.accessType}
                        </div>
                        <div className="font-display text-xl text-[var(--cg-ink)] mt-0.5">
                          {sp.name}
                        </div>
                        <div className="text-xs text-[var(--cg-muted)] mt-1">
                          {sp.entryPrice} · Cap {sp.capacity}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === sp.id}
                        onClick={() => handleClaimSpace(sp.id)}
                        className="w-full py-2 border border-[var(--cg-ink)] bg-[var(--cg-cream)] text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {busyId === sp.id ? "Claiming..." : "Claim Space"}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Community Signals Triage */}
            <section className="space-y-4">
              <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                COMMUNITY SIGNALS TRIAGE
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                {relevantSignals.map((sig) => (
                  <div
                    key={sig.id}
                    className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase">
                        <span className="inline-flex items-center gap-1 text-[var(--cg-crimson)]">
                          {sig.type === "observation" ? (
                            <Trees className="w-3.5 h-3.5" />
                          ) : (
                            <Megaphone className="w-3.5 h-3.5" />
                          )}
                          {sig.type === "observation"
                            ? "Parkability"
                            : "CivicSignal"}
                        </span>
                        <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)]">
                          {sig.status}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-[var(--cg-ink)] mt-1.5">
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
                            onClick={() => handleSignalTriage(sig.id, st)}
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
