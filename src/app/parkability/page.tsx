"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Trees,
  Plus,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Upload,
  X,
  Loader2,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import { TopographicPattern } from "@/components/TopographicPattern";
import {
  AvailabilityStatus,
  CommunitySignal,
  ObstructionLevel,
  ParkabilityAttributes,
  PathSurface,
  PathWidth,
  SeatingLevel,
  ShadeLevel,
  StepsOrCurb,
} from "@/lib/types";
import { compressImageFile } from "@/lib/storage";

const COMFORT_FILTERS = [
  "More shaded",
  "Seating available",
  "Water available",
  "Smoother path",
  "Fewer obstacles",
  "Stroller guidance",
] as const;

type ComfortFilter = (typeof COMFORT_FILTERS)[number];

const DEFAULT_ATTRS: ParkabilityAttributes = {
  path_surface: "Smooth",
  steps_or_curb: "None",
  path_width: "Roomy",
  seating: "Available",
  shade: "High",
  water: "Available",
  toilets: "Unknown",
  obstruction: "None",
};

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function ParkabilityInner() {
  const searchParams = useSearchParams();
  const initialNew = searchParams.get("new") === "1";
  const initialSpaceId = searchParams.get("spaceId") ?? "";

  const { signals, spaces, addSignal } = useSignals();
  const [activeFilters, setActiveFilters] = useState<ComfortFilter[]>([]);
  const [browseSpaceFilter, setBrowseSpaceFilter] = useState<string>(
    initialSpaceId
  );
  const [mode, setMode] = useState<"browse" | "form" | "review" | "published">(
    initialNew ? "form" : "browse"
  );

  // Form state
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(initialSpaceId);
  const [location, setLocation] = useState("");
  const [attrs, setAttrs] = useState<ParkabilityAttributes>(DEFAULT_ATTRS);
  const [notes, setNotes] = useState("");
  const [obsDate, setObsDate] = useState(getLocalTodayStr);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [customTitle, setCustomTitle] = useState("");
  const [formError, setFormError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId),
    [spaces, selectedSpaceId]
  );

  const parkSignals = useMemo(() => {
    let base = signals.filter((s) => s.type === "observation");
    if (browseSpaceFilter) {
      const target = spaces.find((sp) => sp.id === browseSpaceFilter);
      base = base.filter(
        (s) =>
          s.spaceId === browseSpaceFilter ||
          (target &&
            s.location
              .toLowerCase()
              .includes(target.name.toLowerCase().split(" ")[0]))
      );
    }
    if (activeFilters.length === 0) return base;
    return base.filter((s) => {
      const a = s.attributes;
      if (!a) return false;
      return activeFilters.every((f) => {
        switch (f) {
          case "More shaded":
            return a.shade === "High";
          case "Seating available":
            return a.seating === "Available";
          case "Water available":
            return a.water === "Available";
          case "Smoother path":
            return a.path_surface === "Smooth";
          case "Fewer obstacles":
            return a.obstruction === "None";
          case "Stroller guidance":
            return (
              a.path_surface === "Smooth" &&
              (a.steps_or_curb === "None" || a.steps_or_curb === "Low") &&
              a.path_width === "Roomy"
            );
        }
      });
    });
  }, [signals, activeFilters, browseSpaceFilter, spaces]);

  const toggleFilter = (f: ComfortFilter) => {
    setActiveFilters((prev) =>
      prev.includes(f) ? prev.filter((item) => item !== f) : [...prev, f]
    );
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageData(compressed);
      setFormError("");
    } catch {
      setFormError("Could not process image. Please try another file.");
    }
  };

  const handleGoToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() && !selectedSpace) {
      setFormError(
        "Please select an open space or enter an approximate park area / entrance."
      );
      return;
    }
    setFormError("");
    const locDisplay =
      location.trim() ||
      (selectedSpace ? `${selectedSpace.name}, ${selectedSpace.city}` : "");
    const titlePrefix = selectedSpace
      ? `${selectedSpace.name} — ${location.trim() || selectedSpace.locality}`
      : locDisplay;
    setCustomTitle(`Parkability note: ${titlePrefix}`);
    setMode("review");
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setFormError("");

    const resolvedLocation = location.trim()
      ? selectedSpace
        ? `${location.trim()}, ${selectedSpace.name}`
        : location.trim()
      : selectedSpace
        ? `${selectedSpace.name}, ${selectedSpace.city}`
        : "Open Space";

    const newSignal: CommunitySignal = {
      id: `obs-${Date.now()}`,
      spaceId: selectedSpaceId || undefined,
      type: "observation",
      title: customTitle.trim() || `Parkability note: ${resolvedLocation}`,
      description:
        notes.trim() ||
        `Observed ${attrs.path_surface.toLowerCase()} path, ${attrs.shade.toLowerCase()} shade, and ${attrs.seating.toLowerCase()} seating.`,
      category: "Park Comfort & Access",
      location: resolvedLocation,
      image: imageData,
      attributes: attrs,
      status: "submitted",
      isDemo: false,
      createdAt: new Date(`${obsDate}T09:00:00`).toISOString(),
    };

    try {
      const res = await addSignal(newSignal);
      if (res && !res.ok) {
        setFormError(res.error || "Unable to publish observation.");
        return;
      }
      setMode("published");
    } catch {
      setFormError("Unexpected error while publishing observation.");
    } finally {
      setIsPublishing(false);
    }
  };

  const resetForm = () => {
    setLocation("");
    setAttrs(DEFAULT_ATTRS);
    setNotes("");
    setImageData(undefined);
    setCustomTitle("");
    setFormError("");
    setMode("browse");
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Crimson Editorial Hero */}
      <section className="relative overflow-hidden bg-[var(--cg-crimson)] text-[var(--cg-cream)] px-5 sm:px-10 lg:px-14 py-12 border-b-2 border-[var(--cg-ink)]">
        <TopographicPattern variant="crimson" />
        <div className="relative z-10 max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--cg-teal)] text-[var(--cg-cream)] text-xs font-mono uppercase tracking-widest border border-[var(--cg-ink)]">
              <Trees className="w-3.5 h-3.5" aria-hidden="true" />
              Parkability · On-the-Ground Comfort &amp; Access
            </div>
            <h1 className="font-display text-[clamp(2.75rem,7.2vw,5.5rem)] leading-[0.86]">
              PARKABILITY
            </h1>
            <p className="font-editorial italic text-lg sm:text-xl text-[var(--cg-cream)]/95 max-w-2xl">
              Know your space before you go — practical shade, path surface,
              seating, and access observations across open spaces.
            </p>
          </div>

          {mode === "browse" ? (
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setMode("form");
              }}
              className="group inline-flex items-center justify-center gap-2 px-5 py-3 bg-[var(--cg-coral)] text-[var(--cg-ink)] border-2 border-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>ADD OBSERVATION</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-2 px-4 py-2.5 border-2 border-[var(--cg-cream)]/60 bg-[var(--cg-ink)]/40 text-xs font-mono uppercase tracking-wider text-[var(--cg-cream)] hover:bg-[var(--cg-ink)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Observations
            </button>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-6">
        {/* Disclaimer */}
        <div className="flex items-start gap-2.5 bg-[var(--cg-surface)] border border-[var(--cg-border)] px-4 py-3 text-xs sm:text-sm text-[var(--cg-muted)]">
          <AlertCircle
            className="w-4 h-4 text-[var(--cg-teal)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Community observations, not an accessibility or safety
            certification. Conditions can change.
          </span>
        </div>

        {mode === "browse" && (
          <>
            {/* Filters */}
            <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                  Filter by comfort &amp; open space ({parkSignals.length})
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <label
                    htmlFor="park-browse-space"
                    className="text-xs font-mono uppercase text-[var(--cg-muted)] shrink-0"
                  >
                    Space:
                  </label>
                  <select
                    id="park-browse-space"
                    value={browseSpaceFilter}
                    onChange={(e) => setBrowseSpaceFilter(e.target.value)}
                    className="w-full sm:w-64 px-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                  >
                    <option value="">All Open Spaces</option>
                    {spaces.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({sp.city})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {COMFORT_FILTERS.map((filter) => {
                  const active = activeFilters.includes(filter);
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => toggleFilter(filter)}
                      className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)]"
                          : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)]"
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
                {(activeFilters.length > 0 || browseSpaceFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilters([]);
                      setBrowseSpaceFilter("");
                    }}
                    className="px-3 py-1.5 text-xs font-mono uppercase text-[var(--cg-crimson)] hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {/* Observations Grid */}
            {parkSignals.length === 0 ? (
              <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-10 text-center space-y-3">
                <p className="font-display text-2xl text-[var(--cg-ink)]">
                  NO MATCHING OBSERVATIONS YET
                </p>
                <p className="text-sm text-[var(--cg-muted)]">
                  Try clearing a filter or add the first comfort observation for
                  this space.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {parkSignals.map((signal) => (
                  <SignalCard key={signal.id} signal={signal} />
                ))}
              </div>
            )}
          </>
        )}

        {mode === "form" && (
          <form
            onSubmit={handleGoToReview}
            className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 sm:p-8 space-y-6 max-w-3xl"
          >
            <div className="border-b border-[var(--cg-border)] pb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-teal)]">
                Step 1 of 2 · Field Attributes
              </span>
              <h2 className="font-display text-3xl text-[var(--cg-ink)] mt-1">
                ADD A PARKABILITY OBSERVATION
              </h2>
            </div>

            {formError && (
              <div className="bg-[var(--cg-crimson)]/10 border border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)] font-medium">
                {formError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="park-space"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Open Space
                </label>
                <select
                  id="park-space"
                  value={selectedSpaceId}
                  onChange={(e) => setSelectedSpaceId(e.target.value)}
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2.5 text-sm text-[var(--cg-ink)]"
                >
                  <option value="">General / Other Open Space</option>
                  {spaces.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} — {sp.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="park-date"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Observation Date
                </label>
                <input
                  id="park-date"
                  type="date"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2.5 text-sm text-[var(--cg-ink)]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="park-location"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Approximate Area or Entrance{" "}
                {!selectedSpace ? "*" : "(Optional if whole space)"}
              </label>
              <input
                id="park-location"
                type="text"
                required={!selectedSpace}
                placeholder="e.g., Main Gate, Garden Loop, East Lawn"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <SelectField
                label="Path Surface"
                value={attrs.path_surface}
                options={["Smooth", "Uneven", "Gravel", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, path_surface: v as PathSurface })
                }
              />
              <SelectField
                label="Steps or Curb"
                value={attrs.steps_or_curb}
                options={["None", "Low", "Several", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, steps_or_curb: v as StepsOrCurb })
                }
              />
              <SelectField
                label="Path Width"
                value={attrs.path_width}
                options={["Roomy", "Narrow", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, path_width: v as PathWidth })
                }
              />
              <SelectField
                label="Seating"
                value={attrs.seating}
                options={["Available", "Limited", "None", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, seating: v as SeatingLevel })
                }
              />
              <SelectField
                label="Shade"
                value={attrs.shade}
                options={["High", "Some", "Low", "Unknown"]}
                onChange={(v) => setAttrs({ ...attrs, shade: v as ShadeLevel })}
              />
              <SelectField
                label="Drinking Water"
                value={attrs.water}
                options={["Available", "Unavailable", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, water: v as AvailabilityStatus })
                }
              />
              <SelectField
                label="Toilets"
                value={attrs.toilets}
                options={["Available", "Unavailable", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, toilets: v as AvailabilityStatus })
                }
              />
              <SelectField
                label="Obstruction"
                value={attrs.obstruction}
                options={["None", "Temporary", "Significant", "Unknown"]}
                onChange={(v) =>
                  setAttrs({ ...attrs, obstruction: v as ObstructionLevel })
                }
              />
            </div>

            <div>
              <label
                htmlFor="park-notes"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Optional Notes
              </label>
              <textarea
                id="park-notes"
                rows={3}
                placeholder="Helpful details for visitors (e.g., bench condition, tree shade, ramp slope)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div>
              <span className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5">
                Optional Photograph
              </span>
              {imageData ? (
                <div className="relative inline-block">
                  <Image
                    src={imageData}
                    alt="Observation preview"
                    width={240}
                    height={128}
                    loading="eager"
                    unoptimized={
                      imageData.startsWith("data:") ||
                      imageData.startsWith("blob:")
                    }
                    className="h-32 w-auto border-2 border-[var(--cg-ink)] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageData(undefined)}
                    aria-label="Remove image"
                    className="absolute -top-2 -right-2 p-1 bg-[var(--cg-ink)] text-[var(--cg-cream)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 px-4 py-2.5 border border-dashed border-[var(--cg-ink)]/40 bg-[var(--cg-cream)] text-sm text-[var(--cg-ink)] hover:border-[var(--cg-crimson)] cursor-pointer transition-colors">
                  <Upload
                    className="w-4 h-4 text-[var(--cg-crimson)]"
                    aria-hidden="true"
                  />
                  <span>Upload photo (compressed locally)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors cursor-pointer"
              >
                <span>REVIEW OBSERVATION</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </form>
        )}

        {mode === "review" && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 sm:p-8 space-y-5 max-w-3xl">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[var(--cg-border)] pb-3">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-teal)]">
                  Step 2 of 2 · Confirm &amp; Publish
                </span>
                <h2 className="font-display text-3xl text-[var(--cg-ink)] mt-1">
                  REVIEW YOUR OBSERVATION
                </h2>
              </div>
              <span className="text-xs font-mono uppercase px-2.5 py-1 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[var(--cg-muted)]">
                Editable before publishing
              </span>
            </div>

            {formError && (
              <div className="bg-[var(--cg-crimson)]/10 border border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)] font-medium">
                {formError}
              </div>
            )}

            <div>
              <label
                htmlFor="review-title"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Observation Title
              </label>
              <input
                id="review-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm font-semibold text-[var(--cg-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="review-notes"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="review-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {Object.entries(attrs).map(([k, v]) => (
                <div
                  key={k}
                  className="bg-[var(--cg-cream)] border border-[var(--cg-border)] p-2.5"
                >
                  <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                    {k.replace(/_/g, " ")}
                  </div>
                  <div className="text-sm font-semibold text-[var(--cg-ink)] mt-0.5">
                    {v}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                disabled={isPublishing}
                onClick={() => setMode("form")}
                className="px-4 py-2.5 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] cursor-pointer disabled:opacity-50"
              >
                Edit Attributes
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublish}
                className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isPublishing && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {isPublishing ? "PUBLISHING..." : "PUBLISH OBSERVATION"}
                </span>
                {!isPublishing && (
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                )}
              </button>
            </div>
          </div>
        )}

        {mode === "published" && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 text-center space-y-4 max-w-xl mx-auto">
            <div className="w-12 h-12 bg-[var(--cg-teal)]/15 border border-[var(--cg-teal)] text-[var(--cg-teal)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-display text-3xl text-[var(--cg-ink)]">
              OBSERVATION PUBLISHED!
            </h2>
            <p className="text-sm text-[var(--cg-muted)]">
              Your comfort observation is now persisted and live across
              Parkability and the shared Community feed.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-base tracking-wide hover:bg-[var(--cg-crimson-deep)] cursor-pointer"
              >
                VIEW IN PARKABILITY
              </button>
              <Link
                href={
                  selectedSpaceId
                    ? `/spaces/${selectedSpaceId}`
                    : "/community"
                }
                className="group px-5 py-2.5 border border-[var(--cg-ink)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] inline-flex items-center gap-1.5"
              >
                <span>
                  {selectedSpaceId ? "Back to Space" : "Open Community Feed"}
                </span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-[11px] font-mono uppercase text-[var(--cg-muted)] mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-2.5 py-2 text-sm text-[var(--cg-ink)]"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

function ParkabilityWrapper() {
  const searchParams = useSearchParams();
  const key = `${searchParams.get("new") ?? ""}-${searchParams.get("spaceId") ?? ""}`;
  return <ParkabilityInner key={key} />;
}

export default function ParkabilityPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cg-cream)] p-10 text-center font-mono text-xs uppercase tracking-widest text-[var(--cg-muted)]">
          Loading Parkability...
        </div>
      }
    >
      <ParkabilityWrapper />
    </Suspense>
  );
}
