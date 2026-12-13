"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  ACTIVITY_CATEGORIES,
  AccessType,
  FACILITY_OPTIONS,
  FacilityOption,
  SPACE_CATEGORIES,
} from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SpaceCard } from "@/components/SpaceCard";

function ExploreContent() {
  const searchParams = useSearchParams();
  const { spaces, selectedCity, setSelectedCity, preferences } = useSignals();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [activity, setActivity] = useState(searchParams.get("activity") ?? "");
  const [visitDate, setVisitDate] = useState(searchParams.get("date") ?? "");
  const [savedOnly, setSavedOnly] = useState(false);
  const [accessType, setAccessType] = useState<AccessType | "">("");
  const [selectedFacilities, setSelectedFacilities] = useState<
    FacilityOption[]
  >([]);
  const [sortBy, setSortBy] = useState<"recommended" | "name">("recommended");

  const cities = useMemo(
    () => Array.from(new Set(spaces.map((s) => s.city))),
    [spaces]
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
    setAccessType("");
    setSelectedFacilities([]);
    setSelectedCity(null);
  };

  const filteredSpaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = spaces.filter((space) => {
      if (savedOnly && !preferences.savedSpaces.includes(space.id)) return false;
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
      if (q) {
        const haystack =
          `${space.name} ${space.city} ${space.locality} ${space.category} ${space.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [
    spaces,
    selectedCity,
    category,
    activity,
    savedOnly,
    preferences.savedSpaces,
    accessType,
    selectedFacilities,
    query,
    sortBy,
  ]);

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Header */}
      <section className="bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-12">
        <div className="max-w-7xl mx-auto space-y-4">
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-coral)]">
            Open Spaces Catalogue
          </p>
          <h1 className="font-display text-5xl sm:text-7xl leading-[0.88]">
            EXPLORE SPACES
          </h1>
          <p className="text-sm sm:text-base text-[var(--cg-cream)]/85 max-w-2xl">
            Browse parks, open grounds, waterfronts, and community venues across
            cities. Filter by activity, facilities, or reservation mode.
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bg-[var(--cg-surface)] border-b border-[var(--cg-border)] px-6 sm:px-10 lg:px-14 py-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search space, city, or locality..."
                aria-label="Search spaces"
                className="w-full pl-9 pr-3 py-2.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm text-[var(--cg-ink)]"
              />
            </div>

            {/* City */}
            <select
              value={selectedCity ?? ""}
              onChange={(e) => setSelectedCity(e.target.value || null)}
              aria-label="Filter by city"
              className="px-3 py-2.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm text-[var(--cg-ink)]"
            >
              <option value="">All Cities</option>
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
              className="px-3 py-2.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm text-[var(--cg-ink)]"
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
              className="px-3 py-2.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-sm text-[var(--cg-ink)]"
            >
              <option value="">All Activities</option>
              {ACTIVITY_CATEGORIES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Secondary Row: Access Type + Facilities + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-mono uppercase text-[var(--cg-muted)] mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Access:
              </span>
              {(["", "Open Access", "Reservable", "Request Based"] as const).map(
                (mode) => (
                  <button
                    key={mode || "all"}
                    type="button"
                    onClick={() => setAccessType(mode)}
                    className={`px-2.5 py-1 text-xs font-medium border cursor-pointer transition-colors ${
                      accessType === mode
                        ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)]"
                        : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)]"
                    }`}
                  >
                    {mode || "All"}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`px-2.5 py-1 text-xs font-medium border cursor-pointer transition-colors ${
                  savedOnly
                    ? "bg-[var(--cg-amber)] text-[var(--cg-ink)] border-[var(--cg-ink)]"
                    : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)]"
                }`}
              >
                Saved ({preferences.savedSpaces.length})
              </button>

              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                aria-label="Filter by visit date"
                className="px-2.5 py-1 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
              />

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "recommended" | "name")
                }
                aria-label="Sort spaces"
                className="px-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs font-medium"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cg-crimson)] hover:underline cursor-pointer"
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
                      : "bg-[var(--cg-surface)] text-[var(--cg-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]"
                  }`}
                >
                  {fac}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Results Grid */}
      <section className="px-6 sm:px-10 lg:px-14 py-12">
        <div className="max-w-7xl mx-auto space-y-6">
          <p className="text-sm font-medium text-[var(--cg-muted)]">
            Showing <strong className="text-[var(--cg-ink)]">{filteredSpaces.length}</strong>{" "}
            {filteredSpaces.length === 1 ? "space" : "spaces"}
          </p>

          {filteredSpaces.length === 0 ? (
            <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-10 text-center space-y-4">
              <p className="font-display text-3xl text-[var(--cg-ink)]">
                NO MATCHING SPACES
              </p>
              <p className="text-sm text-[var(--cg-muted)] max-w-md mx-auto">
                Try clearing some facility filters or switching to All Cities.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide cursor-pointer"
              >
                RESET FILTERS
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSpaces.map((space) => (
                <SpaceCard key={space.id} space={space} />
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
        <div className="p-10 text-sm text-[var(--cg-muted)]">
          Loading spaces…
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
