"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Trees,
  Plus,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Upload,
  X,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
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

export default function ParkabilityPage() {
  const { signals, addSignal } = useSignals();
  const [activeFilters, setActiveFilters] = useState<ComfortFilter[]>([]);
  const [mode, setMode] = useState<"browse" | "form" | "review" | "published">(
    "browse"
  );

  // Form state
  const [location, setLocation] = useState("");
  const [attrs, setAttrs] = useState<ParkabilityAttributes>(DEFAULT_ATTRS);
  const [notes, setNotes] = useState("");
  const [obsDate, setObsDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [customTitle, setCustomTitle] = useState("");
  const [formError, setFormError] = useState("");

  const parkSignals = useMemo(() => {
    const base = signals.filter((s) => s.type === "observation");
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
  }, [signals, activeFilters]);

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
    } catch {
      setFormError("Could not process image. Please try another file.");
    }
  };

  const handleGoToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      setFormError("Please enter an approximate park area or entrance.");
      return;
    }
    setFormError("");
    setCustomTitle(`Parkability note: ${location.trim()}`);
    setMode("review");
  };

  const handlePublish = () => {
    const newSignal: CommunitySignal = {
      id: `obs-${Date.now()}`,
      type: "observation",
      title: customTitle.trim() || `Parkability note: ${location.trim()}`,
      description:
        notes.trim() ||
        `Observed ${attrs.path_surface.toLowerCase()} path, ${attrs.shade.toLowerCase()} shade, and ${attrs.seating.toLowerCase()} seating.`,
      category: "Park Comfort & Access",
      location: location.trim(),
      image: imageData,
      attributes: attrs,
      status: "submitted",
      isDemo: false,
      createdAt: new Date(obsDate).toISOString(),
    };
    addSignal(newSignal);
    setMode("published");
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cg-crimson)]">
            <Trees className="w-4 h-4" />
            Parkability
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--cg-ink)] mt-1">
            Know your space before you go.
          </h1>
          <p className="text-sm text-[var(--cg-muted)] mt-1">
            Practical comfort and accessibility observations for Kamala Nehru
            Park / Deccan, Pune.
          </p>
        </div>

        {mode === "browse" ? (
          <button
            type="button"
            onClick={() => setMode("form")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--cg-crimson)] text-white text-sm font-semibold hover:bg-[var(--cg-crimson-deep)] transition-colors shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Observation
          </button>
        ) : (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--cg-border)] bg-white text-sm font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Observations
          </button>
        )}
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl bg-white border border-[var(--cg-border)] px-4 py-3 text-xs sm:text-sm text-[var(--cg-muted)]">
        <AlertCircle className="w-4 h-4 text-[var(--cg-teal)] shrink-0 mt-0.5" />
        <span>
          Community observations, not an accessibility or safety certification.
          Conditions can change.
        </span>
      </div>

      {mode === "browse" && (
        <>
          {/* Comfort Filters */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
              Filter by comfort &amp; access
            </div>
            <div className="flex flex-wrap gap-2">
              {COMFORT_FILTERS.map((filter) => {
                const active = activeFilters.includes(filter);
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => toggleFilter(filter)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                      active
                        ? "bg-[var(--cg-crimson)] text-white border-[var(--cg-crimson)]"
                        : "bg-white text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)]/40"
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
              {activeFilters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFilters([])}
                  className="px-3 py-1.5 text-xs font-medium text-[var(--cg-coral)] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Observations Grid */}
          {parkSignals.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[var(--cg-border)] p-8 text-center space-y-3">
              <p className="text-base font-semibold text-[var(--cg-ink)]">
                No observations match these filters yet.
              </p>
              <p className="text-sm text-[var(--cg-muted)]">
                Try clearing a filter or add a new observation for this area.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
          className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 sm:p-8 space-y-6 max-w-3xl"
        >
          <h2 className="font-heading text-xl font-bold text-[var(--cg-ink)]">
            Add a Parkability Observation
          </h2>

          {formError && (
            <div className="rounded-xl bg-[var(--cg-coral)]/15 border border-[var(--cg-coral)]/30 px-4 py-3 text-sm text-[var(--cg-coral)]">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="park-location"
                className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
              >
                Approximate park area or entrance *
              </label>
              <input
                id="park-location"
                type="text"
                required
                placeholder="e.g., Main Gate, Garden Loop, East Lawn"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
              />
            </div>

            <div>
              <label
                htmlFor="park-date"
                className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
              >
                Observation date
              </label>
              <input
                id="park-date"
                type="date"
                value={obsDate}
                onChange={(e) => setObsDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
              />
            </div>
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
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Optional notes
            </label>
            <textarea
              id="park-notes"
              rows={3}
              placeholder="Helpful details for visitors (e.g., bench condition, tree shade, ramp slope)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5">
              Optional photograph
            </label>
            {imageData ? (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageData}
                  alt="Observation preview"
                  className="h-32 rounded-xl border border-[var(--cg-border)] object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageData(undefined)}
                  aria-label="Remove image"
                  className="absolute -top-2 -right-2 p-1 rounded-full bg-[var(--cg-ink)] text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[var(--cg-border)] bg-[var(--cg-cream)]/60 text-sm text-[var(--cg-ink)] hover:border-[var(--cg-crimson)] cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[var(--cg-crimson)]" />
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

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl border border-[var(--cg-border)] text-sm font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[var(--cg-crimson)] text-white text-sm font-semibold hover:bg-[var(--cg-crimson-deep)] transition-colors"
            >
              Review Observation
            </button>
          </div>
        </form>
      )}

      {mode === "review" && (
        <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 sm:p-8 space-y-5 max-w-3xl">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-xl font-bold text-[var(--cg-ink)]">
              Review Your Observation
            </h2>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--cg-cream)] text-[var(--cg-muted)]">
              Editable before publishing
            </span>
          </div>

          <div>
            <label
              htmlFor="review-title"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Observation Title
            </label>
            <input
              id="review-title"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm font-semibold text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div>
            <label
              htmlFor="review-notes"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="review-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.entries(attrs).map(([k, v]) => (
              <div
                key={k}
                className="rounded-xl bg-[var(--cg-cream)] border border-[var(--cg-border)] p-2.5"
              >
                <div className="text-[11px] text-[var(--cg-muted)] capitalize">
                  {k.replace(/_/g, " ")}
                </div>
                <div className="text-sm font-semibold text-[var(--cg-ink)]">{v}</div>
              </div>
            ))}
          </div>

          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMode("form")}
              className="px-4 py-2.5 rounded-xl border border-[var(--cg-border)] text-sm font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
            >
              Edit Attributes
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="px-5 py-2.5 rounded-xl bg-[var(--cg-crimson)] text-white text-sm font-semibold hover:bg-[var(--cg-crimson-deep)] transition-colors"
            >
              Publish Observation
            </button>
          </div>
        </div>
      )}

      {mode === "published" && (
        <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-8 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-[var(--cg-teal)]/15 text-[var(--cg-crimson)] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-heading text-2xl font-bold text-[var(--cg-ink)]">
            Observation Published!
          </h2>
          <p className="text-sm text-[var(--cg-muted)]">
            Your observation is now live in Parkability and the shared Explore
            community feed.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl bg-[var(--cg-crimson)] text-white text-sm font-semibold hover:bg-[var(--cg-crimson-deep)]"
            >
              View in Parkability
            </button>
            <Link
              href="/explore"
              className="px-4 py-2.5 rounded-xl border border-[var(--cg-border)] text-sm font-semibold text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
            >
              Open Explore Feed
            </Link>
          </div>
        </div>
      )}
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
      <label className="block text-xs font-medium text-[var(--cg-muted)] mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-2.5 py-2 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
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
