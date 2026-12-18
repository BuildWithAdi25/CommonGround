"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  LayoutGrid,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  ACTIVITY_CATEGORIES,
  AccessType,
  FACILITY_OPTIONS,
  FacilityOption,
  OpenSpace,
  SPACE_CATEGORIES,
} from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SpaceCard } from "@/components/SpaceCard";
import { SpaceMapExplorer } from "@/components/SpaceMapExplorer";
import { TopographicPattern } from "@/components/TopographicPattern";

function ExploreContent() {
  const searchParams = useSearchParams();
  const {
    spaces,
    resources,
    slots,
    bookings,
    selectedCity,
    setSelectedCity,
    preferences,
    checkInSpace,
    user,
  } = useSignals();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [activity, setActivity] = useState(searchParams.get("activity") ?? "");
  const [visitDate, setVisitDate] = useState(searchParams.get("date") ?? "");
  const [savedOnly, setSavedOnly] = useState(false);
  const [dateNightOnly, setDateNightOnly] = useState(false);
  const [accessType, setAccessType] = useState<AccessType | "">("");
  const [selectedFacilities, setSelectedFacilities] = useState<
    FacilityOption[]
  >([]);
  const [sortBy, setSortBy] = useState<"recommended" | "name" | "occupancy">(
    "recommended"
  );
  const [viewMode, setViewMode] = useState<"grid" | "map">(
    searchParams.get("view") === "map" ? "map" : "grid"
  );
  const [activeMapSpaceId, setActiveMapSpaceId] = useState<string | undefined>(
    undefined
  );
  const [checkInStatus, setCheckInStatus] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const visibleSpaces = useMemo(
    () =>
      spaces.filter(
        (s) =>
          s.listingStatus !== "paused" ||
          (user && (user.role === "admin" || s.ownerUserId === user.id))
      ),
    [spaces, user]
  );

  const cities = useMemo(
    () => Array.from(new Set(visibleSpaces.map((s) => s.city))),
    [visibleSpaces]
  );

  const toggleFacility = (fac: FacilityOption) => {
    setSelectedFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const resetFilters = () => {
    setQuery("");
    setCategory("");
    setActivity("");
    setVisitDate("");
    setSavedOnly(false);
    setDateNightOnly(false);
    setAccessType("");
    setSelectedFacilities([]);
    setSelectedCity(null);
  };

  const availabilityBySpace = useMemo(() => {
    const result = new Map<string, { available: boolean; label?: string }>();
    if (!visitDate) return result;

    for (const space of visibleSpaces) {
      if (space.accessType === "Open Access") {
        result.set(space.id, {
          available: true,
          label: `Open Access · Available ${visitDate}`,
        });
        continue;
      }

      const spaceRes = resources.filter(
        (r) => r.spaceId === space.id && r.isActive
      );
      if (spaceRes.length === 0) {
        result.set(space.id, {
          available: true,
          label: `${space.accessType} · Flexible hours on ${visitDate}`,
        });
        continue;
      }

      const resIds = new Set(spaceRes.map((r) => r.id));
      const candidateSlots = slots.filter(
        (sl) =>
          resIds.has(sl.resourceId) &&
          (sl.date === "daily" || sl.date === visitDate)
      );

      if (candidateSlots.length === 0) {
        result.set(space.id, {
          available: true,
          label: `Available for custom slot on ${visitDate}`,
        });
        continue;
      }

      let openCount = 0;
      for (const sl of candidateSlots) {
        if (sl.status !== "Available") continue;
        const hasConflict = bookings.some(
          (b) =>
            b.resourceId === sl.resourceId &&
            b.visitDate === visitDate &&
            b.status !== "Cancelled" &&
            b.status !== "Rejected" &&
            !(sl.endTime <= b.startTime || sl.startTime >= b.endTime)
        );
        if (!hasConflict) openCount += 1;
      }

      if (openCount === 0) {
        result.set(space.id, { available: false });
      } else {
        result.set(space.id, {
          available: true,
          label: `${openCount} ${openCount === 1 ? "slot" : "slots"} open on ${visitDate}`,
        });
      }
    }

    return result;
  }, [visibleSpaces, resources, slots, bookings, visitDate]);

  const filteredSpaces = useMemo<OpenSpace[]>(() => {
    const q = query.trim().toLowerCase();
    const list = visibleSpaces.filter((space) => {
      if (savedOnly && !preferences.savedSpaces.includes(space.id)) return false;
      if (
        dateNightOnly &&
        !space.activities.includes("Date Night") &&
        !space.activities.includes("Anniversary")
      ) {
        return false;
      }
      if (selectedCity && space.city !== selectedCity) return false;
      if (category && space.category !== category) return false;
      if (activity && !space.activities.includes(activity as never))
        return false;
      if (accessType && space.accessType !== accessType) return false;
      if (
        selectedFacilities.length > 0 &&
        !selectedFacilities.every((f) => space.amenities.includes(f))
      ) {
        return false;
      }
      if (visitDate) {
        const av = availabilityBySpace.get(space.id);
        if (av && !av.available) return false;
      }
      if (q) {
        const haystack =
          `${space.name} ${space.city} ${space.country ?? ""} ${space.locality} ${space.category} ${space.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "occupancy") {
      return [...list].sort(
        (a, b) =>
          a.currentOccupancy / Math.max(1, a.capacity) -
          b.currentOccupancy / Math.max(1, b.capacity)
      );
    }
    return list;
  }, [
    visibleSpaces,
    selectedCity,
    category,
    activity,
    savedOnly,
    dateNightOnly,
    preferences.savedSpaces,
    accessType,
    selectedFacilities,
    visitDate,
    availabilityBySpace,
    query,
    sortBy,
  ]);

  const handleMapCheckIn = async (spaceId: string) => {
    setCheckInStatus(null);
    const res = await checkInSpace(spaceId, "checkin", 1);
    if (!res.ok) {
      setCheckInStatus({
        type: "error",
        text: res.error ?? "Unable to check in.",
      });
      return;
    }
    if (res.space) {
      setCheckInStatus({
        type: "ok",
        text: `Checked in to ${res.space.name} — Live occupancy: ${res.space.currentOccupancy}/${res.space.capacity}.`,
      });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Crimson Editorial Header */}
      <section className="relative bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-10 sm:py-14 border-b-2 border-[var(--cg-ink)] overflow-hidden">
        <TopographicPattern variant="crimson" />
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 right-0 w-[26%] bg-[var(--cg-coral)]/90 pointer-events-none"
          style={{ clipPath: "polygon(28% 0, 100% 0, 100% 100%, 0% 100%)" }}
        >
          <TopographicPattern variant="vermilion" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3 min-w-0 max-w-3xl">
            <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-coral)]">
              Global Open Spaces Catalogue · {visibleSpaces.length} Verified
              Places
            </p>
            <h1 className="font-display text-[clamp(2.55rem,6.5vw,5rem)] leading-[0.88] text-[var(--cg-cream)]">
              EXPLORE SPACES
            </h1>
            <p className="font-editorial italic text-lg sm:text-xl text-[var(--cg-cream)]/90 max-w-2xl leading-snug">
              Browse parks, waterfronts, and community venues across{" "}
              {cities.length} global cities. Switch between the Directory and
              Live Coordinate Map.
            </p>
          </div>

          <div className="flex items-end gap-4">
            {/* Grid / Map View Toggle */}
            <div
              role="group"
              aria-label="Explore view mode"
              className="inline-flex border-2 border-[var(--cg-ink)] bg-[var(--cg-ink)] shadow-[4px_4px_0px_rgba(17,17,17,0.35)]"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs font-mono uppercase cursor-pointer transition-colors ${
                  viewMode === "grid"
                    ? "bg-[var(--cg-coral)] text-[var(--cg-ink)] font-bold"
                    : "bg-[var(--cg-ink)] text-[var(--cg-cream)] hover:bg-white/10"
                }`}
              >
                <LayoutGrid className="w-4 h-4 shrink-0" /> Directory
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                aria-pressed={viewMode === "map"}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs font-mono uppercase cursor-pointer transition-colors ${
                  viewMode === "map"
                    ? "bg-[var(--cg-coral)] text-[var(--cg-ink)] font-bold"
                    : "bg-[var(--cg-ink)] text-[var(--cg-cream)] hover:bg-white/10"
                }`}
              >
                <MapIcon className="w-4 h-4 shrink-0" /> Interactive Map
              </button>
            </div>

            <span className="hidden lg:block text-[10px] font-mono tracking-widest uppercase [writing-mode:vertical-rl] text-[var(--cg-ink)] font-semibold">
              {cities.length} CITIES · LIVE ATLAS
            </span>
          </div>
        </div>
      </section>

      {/* Architectural Filter Bar */}
      <section className="bg-[var(--cg-surface)] border-b-2 border-[var(--cg-ink)] px-5 sm:px-10 lg:px-14 py-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="relative lg:col-span-2 min-w-0">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-crimson)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search space, city, country, or locality..."
                aria-label="Search spaces"
                className="w-full pl-9 pr-3 py-2.5 bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] text-sm text-[var(--cg-ink)] placeholder:text-[var(--cg-muted)]"
              />
            </div>

            {/* City */}
            <select
              value={selectedCity ?? ""}
              onChange={(e) => setSelectedCity(e.target.value || null)}
              aria-label="Filter by city"
              className="w-full px-3 py-2.5 bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] text-sm text-[var(--cg-ink)]"
            >
              <option value="">All Cities ({cities.length})</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Category */}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2.5 bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] text-sm text-[var(--cg-ink)]"
            >
              <option value="">All Categories</option>
              {SPACE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Activity */}
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              aria-label="Filter by activity"
              className="w-full px-3 py-2.5 bg-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] text-sm text-[var(--cg-ink)]"
            >
              <option value="">All Activities</option>
              {ACTIVITY_CATEGORIES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Secondary Row: Access Type + Date + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--cg-border)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)] mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--cg-crimson)]" />{" "}
                Access:
              </span>
              {(["", "Open Access", "Reservable", "Request Based"] as const).map(
                (mode) => (
                  <button
                    key={mode || "all"}
                    type="button"
                    onClick={() => setAccessType(mode)}
                    className={`px-2.5 py-1 text-xs font-mono uppercase border cursor-pointer transition-colors ${
                      accessType === mode
                        ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)]"
                        : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25 hover:border-[var(--cg-crimson)]"
                    }`}
                  >
                    {mode || "All"}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto">
              <button
                type="button"
                onClick={() => setDateNightOnly((v) => !v)}
                className={`px-2.5 py-1 text-xs font-mono uppercase border cursor-pointer transition-colors ${
                  dateNightOnly
                    ? "bg-[var(--cg-coral)] text-[var(--cg-ink)] border-[var(--cg-ink)] font-semibold"
                    : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25 hover:border-[var(--cg-ink)]"
                }`}
              >
                Date &amp; Anniversary
              </button>

              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`px-2.5 py-1 text-xs font-mono uppercase border cursor-pointer transition-colors ${
                  savedOnly
                    ? "bg-[var(--cg-amber)] text-[var(--cg-ink)] border-[var(--cg-ink)] font-semibold"
                    : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-ink)]/25 hover:border-[var(--cg-ink)]"
                }`}
              >
                Saved ({preferences.savedSpaces.length})
              </button>

              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                aria-label="Filter by visit date"
                className="px-2.5 py-1 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-xs font-mono"
              />

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "recommended" | "name" | "occupancy"
                  )
                }
                aria-label="Sort spaces"
                className="px-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-ink)]/30 text-xs font-mono uppercase"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="occupancy">Sort: Calmest First</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-crimson)] hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* Facilities Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-mono uppercase text-[var(--cg-muted)] mr-1">
              Facilities:
            </span>
            {FACILITY_OPTIONS.map((fac) => {
              const active = selectedFacilities.includes(fac);
              return (
                <button
                  key={fac}
                  type="button"
                  onClick={() => toggleFacility(fac)}
                  className={`px-2.5 py-1 text-xs border cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                      : "bg-[var(--cg-cream)] text-[var(--cg-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-ink)]"
                  }`}
                >
                  {fac}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Results Area */}
      <section className="px-5 sm:px-10 lg:px-14 py-10">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cg-border)] pb-3">
            <p className="text-sm font-mono text-[var(--cg-muted)]">
              Showing{" "}
              <strong className="text-[var(--cg-ink)]">
                {filteredSpaces.length}
              </strong>{" "}
              {filteredSpaces.length === 1 ? "space" : "spaces"}
              {visitDate ? ` with availability on ${visitDate}` : ""}
            </p>
            {checkInStatus && (
              <p
                role="status"
                className={`px-3 py-1.5 text-xs font-mono border-[1.5px] ${
                  checkInStatus.type === "ok"
                    ? "bg-[var(--cg-teal)]/15 border-[var(--cg-teal)] text-[var(--cg-ink)]"
                    : "bg-[var(--cg-crimson)]/15 border-[var(--cg-crimson)] text-[var(--cg-crimson)]"
                }`}
              >
                {checkInStatus.text}
              </p>
            )}
          </div>

          {viewMode === "map" ? (
            <SpaceMapExplorer
              spaces={filteredSpaces}
              selectedCity={selectedCity}
              onSelectCity={(city) => setSelectedCity(city)}
              onCheckIn={(id) => void handleMapCheckIn(id)}
              activeSpaceId={activeMapSpaceId}
              onSelectSpace={(id) => setActiveMapSpaceId(id)}
            />
          ) : filteredSpaces.length === 0 ? (
            <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 sm:p-10 text-center space-y-4">
              <p className="font-display text-3xl text-[var(--cg-ink)]">
                NO MATCHING SPACES
              </p>
              <p className="text-sm text-[var(--cg-muted)] max-w-md mx-auto">
                Try clearing some facility filters, changing the visit date, or
                switching to All Cities.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer"
              >
                RESET FILTERS
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSpaces.map((space) => (
                <SpaceCard
                  key={space.id}
                  space={space}
                  dateBadge={availabilityBySpace.get(space.id)?.label}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cg-cream)] p-10 font-mono text-xs uppercase tracking-widest text-[var(--cg-muted)]">
          Loading spaces…
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
