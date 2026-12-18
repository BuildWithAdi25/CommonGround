"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Megaphone,
  Plus,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Upload,
  X,
  Check,
  Copy,
  Share2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import { TopographicPattern } from "@/components/TopographicPattern";
import {
  CIVIC_CATEGORIES,
  CommunitySignal,
  PriorityLevel,
} from "@/lib/types";
import { generateCivicDraft } from "@/lib/templates";
import { compressImageFile } from "@/lib/storage";

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function CivicSignalInner() {
  const searchParams = useSearchParams();
  const initialNew = searchParams.get("new") === "1";
  const initialSpaceId = searchParams.get("spaceId") ?? "";

  const { signals, spaces, addSignal } = useSignals();
  const [browseSpaceFilter, setBrowseSpaceFilter] = useState<string>(
    initialSpaceId
  );
  const [mode, setMode] = useState<"browse" | "form" | "review" | "published">(
    initialNew ? "form" : "browse"
  );

  // Form state
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(initialSpaceId);
  const [category, setCategory] = useState<string>(CIVIC_CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [subDate, setSubDate] = useState(getLocalTodayStr);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  // Editable review state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftAction, setDraftAction] = useState("");
  const [shareTextEn, setShareTextEn] = useState("");
  const [shareTextMr, setShareTextMr] = useState("");
  const [shareLang, setShareLang] = useState<"en" | "mr">("en");
  const [copied, setCopied] = useState(false);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId),
    [spaces, selectedSpaceId]
  );

  const civicSignals = useMemo(() => {
    let base = signals.filter((s) => s.type === "civic_issue");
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
    return base;
  }, [signals, browseSpaceFilter, spaces]);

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

  const handleGenerateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!location.trim() && !selectedSpace) || !description.trim()) {
      setFormError(
        "Please select a space or enter a location, plus an issue description."
      );
      return;
    }
    setFormError("");
    const spaceLabel = selectedSpace
      ? `${selectedSpace.name}, ${selectedSpace.city}`
      : undefined;
    const effectiveLocation =
      location.trim() ||
      (selectedSpace ? `${selectedSpace.locality}, ${selectedSpace.name}` : "");

    const draft = generateCivicDraft({
      category,
      location: effectiveLocation,
      description,
      priority,
      spaceName: spaceLabel,
    });
    setDraftTitle(draft.title);
    setDraftAction(draft.suggestedAction);
    setShareTextEn(draft.shareTextEn);
    setShareTextMr(draft.shareTextMr);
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
        : "Public Space";

    const newSignal: CommunitySignal = {
      id: `civic-${Date.now()}`,
      spaceId: selectedSpaceId || undefined,
      type: "civic_issue",
      title: draftTitle.trim() || `${category} near ${resolvedLocation}`,
      description: description.trim(),
      category,
      location: resolvedLocation,
      image: imageData,
      priority,
      suggestedAction: draftAction.trim(),
      shareTextEn,
      shareTextMr,
      status: "submitted",
      isDemo: false,
      createdAt: new Date(`${subDate}T09:00:00`).toISOString(),
    };

    try {
      const res = await addSignal(newSignal);
      if (res && !res.ok) {
        setFormError(res.error || "Unable to publish civic report.");
        return;
      }
      setMode("published");
    } catch {
      setFormError("Unexpected error while publishing report.");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopy = async () => {
    const text = shareLang === "en" ? shareTextEn : shareTextMr;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleNativeShare = async () => {
    const text = shareLang === "en" ? shareTextEn : shareTextMr;
    if (typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: draftTitle,
        text,
      });
    } catch {
      // Cancelled
    }
  };

  const resetForm = () => {
    setCategory(CIVIC_CATEGORIES[0]);
    setLocation("");
    setDescription("");
    setPriority("medium");
    setImageData(undefined);
    setFormError("");
    setMode("browse");
  };

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      {/* Topographic Vermilion Editorial Hero */}
      <section className="relative overflow-hidden bg-[var(--cg-coral)] text-[var(--cg-ink)] px-5 sm:px-10 lg:px-14 py-12 border-b-2 border-[var(--cg-ink)]">
        <TopographicPattern variant="vermilion" />
        <div className="relative z-10 max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--cg-ink)] text-[var(--cg-cream)] text-xs font-mono uppercase tracking-widest">
              <Megaphone className="w-3.5 h-3.5 text-[var(--cg-coral)]" aria-hidden="true" />
              CivicSignal · Structured Community Action
            </div>
            <h1 className="font-display text-[clamp(2.75rem,7.2vw,5.5rem)] leading-[0.86]">
              CIVICSIGNAL
            </h1>
            <p className="font-editorial italic text-lg sm:text-xl text-[var(--cg-ink)]/95 max-w-2xl">
              See something? Turn informal park observations into structured,
              bilingual community reports for local follow-through.
            </p>
          </div>

          {mode === "browse" ? (
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setMode("form");
              }}
              className="group inline-flex items-center justify-center gap-2 px-5 py-3 bg-[var(--cg-ink)] text-[var(--cg-cream)] border-2 border-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson)] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>REPORT AN ISSUE</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-2 px-4 py-2.5 border-2 border-[var(--cg-ink)] bg-[var(--cg-cream)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Reports
            </button>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-10 lg:px-14 py-10 space-y-6">
        {/* Disclaimer */}
        <div className="flex items-start gap-2.5 bg-[var(--cg-surface)] border border-[var(--cg-border)] px-4 py-3 text-xs sm:text-sm text-[var(--cg-muted)]">
          <AlertCircle
            className="w-4 h-4 text-[var(--cg-crimson)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            This creates a community-submitted report. It does not file an
            official municipal complaint.
          </span>
        </div>

        {mode === "browse" && (
          <>
            <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                Community Issue Reports ({civicSignals.length})
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label
                  htmlFor="civic-browse-space"
                  className="text-xs font-mono uppercase text-[var(--cg-muted)] shrink-0"
                >
                  Space:
                </label>
                <select
                  id="civic-browse-space"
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
                {browseSpaceFilter && (
                  <button
                    type="button"
                    onClick={() => setBrowseSpaceFilter("")}
                    className="text-xs font-mono uppercase text-[var(--cg-crimson)] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {civicSignals.length === 0 ? (
              <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-10 text-center space-y-3">
                <p className="font-display text-2xl text-[var(--cg-ink)]">
                  NO CIVIC REPORTS FOR THIS SELECTION
                </p>
                <p className="text-sm text-[var(--cg-muted)]">
                  Everything looks clear, or you can file the first report for
                  this space.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {civicSignals.map((signal) => (
                  <SignalCard key={signal.id} signal={signal} />
                ))}
              </div>
            )}
          </>
        )}

        {mode === "form" && (
          <form
            onSubmit={handleGenerateDraft}
            className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 sm:p-8 space-y-5 max-w-3xl"
          >
            <div className="border-b border-[var(--cg-border)] pb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
                Step 1 of 2 · Issue Details
              </span>
              <h2 className="font-display text-3xl text-[var(--cg-ink)] mt-1">
                REPORT A PUBLIC-SPACE ISSUE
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
                  htmlFor="civic-space"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Open Space
                </label>
                <select
                  id="civic-space"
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
                  htmlFor="civic-date"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Submission Date
                </label>
                <input
                  id="civic-date"
                  type="date"
                  value={subDate}
                  onChange={(e) => setSubDate(e.target.value)}
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2.5 text-sm text-[var(--cg-ink)]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="civic-category"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Issue Category *
                </label>
                <select
                  id="civic-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3 py-2.5 text-sm text-[var(--cg-ink)]"
                >
                  {CIVIC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="civic-location"
                  className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
                >
                  Specific Spot / Gate{" "}
                  {!selectedSpace ? "*" : "(Optional if whole space)"}
                </label>
                <input
                  id="civic-location"
                  type="text"
                  required={!selectedSpace}
                  placeholder="e.g., North Gate Walkway, Pier 5 Lawn"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="civic-desc"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Issue Description *
              </label>
              <textarea
                id="civic-desc"
                rows={3}
                required
                placeholder="Describe what you noticed and how it affects visitors..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div>
              <span className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5">
                Community Priority
              </span>
              <div className="grid grid-cols-3 gap-2.5 max-w-sm">
                {(["low", "medium", "high"] as PriorityLevel[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 text-xs font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                      priority === p
                        ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[var(--cg-crimson)]"
                        : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)]"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5">
                Optional Photograph
              </span>
              {imageData ? (
                <div className="relative inline-block">
                  <Image
                    src={imageData}
                    alt="Issue preview"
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
                    className="w-4 h-4 text-[var(--cg-coral)]"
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
                <span>REVIEW SUGGESTED REPORT</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </form>
        )}

        {mode === "review" && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 sm:p-8 space-y-5 max-w-3xl">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[var(--cg-border)] pb-3">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
                  Step 2 of 2 · Bilingual Draft &amp; Publish
                </span>
                <h2 className="font-display text-3xl text-[var(--cg-ink)] mt-1">
                  SUGGESTED REPORT STRUCTURE
                </h2>
              </div>
              <span className="text-xs font-mono uppercase px-2.5 py-1 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[var(--cg-muted)]">
                Template-generated · Editable
              </span>
            </div>

            {formError && (
              <div className="bg-[var(--cg-crimson)]/10 border border-[var(--cg-crimson)] px-4 py-3 text-sm text-[var(--cg-crimson)] font-medium">
                {formError}
              </div>
            )}

            <div>
              <label
                htmlFor="draft-title"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Issue Title
              </label>
              <input
                id="draft-title"
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm font-semibold text-[var(--cg-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="draft-action"
                className="block text-xs font-mono uppercase text-[var(--cg-muted)] mb-1.5"
              >
                Suggested Next Action
              </label>
              <textarea
                id="draft-action"
                rows={2}
                value={draftAction}
                onChange={(e) => setDraftAction(e.target.value)}
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-cream)] px-3.5 py-2.5 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div className="border border-[var(--cg-border)] p-4 space-y-3 bg-[var(--cg-cream)]/60">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                  Share Text Preview
                </span>
                <div className="inline-flex bg-[var(--cg-cream)] p-0.5 border border-[var(--cg-border)]">
                  <button
                    type="button"
                    onClick={() => setShareLang("en")}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      shareLang === "en"
                        ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                        : "text-[var(--cg-muted)]"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareLang("mr")}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      shareLang === "mr"
                        ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                        : "text-[var(--cg-muted)]"
                    }`}
                  >
                    मराठी
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                value={shareLang === "en" ? shareTextEn : shareTextMr}
                onChange={(e) =>
                  shareLang === "en"
                    ? setShareTextEn(e.target.value)
                    : setShareTextMr(e.target.value)
                }
                className="w-full border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 text-sm text-[var(--cg-ink)]"
              />
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                disabled={isPublishing}
                onClick={() => setMode("form")}
                className="px-4 py-2.5 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] cursor-pointer disabled:opacity-50"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublish}
                className="group inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isPublishing && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isPublishing ? "PUBLISHING..." : "PUBLISH REPORT"}</span>
                {!isPublishing && (
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                )}
              </button>
            </div>
          </div>
        )}

        {mode === "published" && (
          <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-6 sm:p-8 space-y-5 max-w-2xl mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 bg-[var(--cg-teal)]/15 border border-[var(--cg-teal)] text-[var(--cg-teal)] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-3xl text-[var(--cg-ink)]">
                  REPORT PUBLISHED!
                </h2>
                <p className="text-sm text-[var(--cg-muted)]">
                  Your report is live in CivicSignal and the Community feed.
                </p>
              </div>
            </div>

            <div className="bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                  Ready to Share
                </span>
                <div className="inline-flex bg-[var(--cg-surface)] p-0.5 border border-[var(--cg-border)]">
                  <button
                    type="button"
                    onClick={() => setShareLang("en")}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      shareLang === "en"
                        ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
                        : "text-[var(--cg-muted)]"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareLang("mr")}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      shareLang === "mr"
                        ? "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
                        : "text-[var(--cg-muted)]"
                    }`}
                  >
                    मराठी
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-[var(--cg-ink)]">
                {shareLang === "en" ? shareTextEn : shareTextMr}
              </pre>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-crimson-deep)] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Copy Report
                    </>
                  )}
                </button>
                {typeof navigator !== "undefined" && "share" in navigator && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-cream)] cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> Share
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-[var(--cg-border)]">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 border border-[var(--cg-border)] text-xs font-mono uppercase tracking-wider text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] cursor-pointer"
              >
                Back to CivicSignal
              </button>
              <Link
                href={
                  selectedSpaceId
                    ? `/spaces/${selectedSpaceId}`
                    : "/community"
                }
                className="group inline-flex items-center gap-1.5 px-5 py-2.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-base tracking-wide hover:bg-[var(--cg-coral-hover)]"
              >
                <span>
                  {selectedSpaceId ? "VIEW ON SPACE PAGE" : "OPEN COMMUNITY FEED"}
                </span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CivicSignalWrapper() {
  const searchParams = useSearchParams();
  const key = `${searchParams.get("new") ?? ""}-${searchParams.get("spaceId") ?? ""}`;
  return <CivicSignalInner key={key} />;
}

export default function CivicSignalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cg-cream)] p-10 text-center font-mono text-xs uppercase tracking-widest text-[var(--cg-muted)]">
          Loading CivicSignal...
        </div>
      }
    >
      <CivicSignalWrapper />
    </Suspense>
  );
}
