"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Megaphone,
  Plus,
  AlertCircle,
  ArrowLeft,
  Upload,
  X,
  Check,
  Copy,
  Share2,
  CheckCircle2,
} from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import {
  CIVIC_CATEGORIES,
  CommunitySignal,
  PriorityLevel,
} from "@/lib/types";
import { generateCivicDraft } from "@/lib/templates";
import { compressImageFile } from "@/lib/storage";

export default function CivicSignalPage() {
  const { signals, addSignal } = useSignals();
  const [mode, setMode] = useState<"browse" | "form" | "review" | "published">(
    "browse"
  );

  // Form state
  const [category, setCategory] = useState<string>(CIVIC_CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [subDate, setSubDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState("");

  // Editable review state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftAction, setDraftAction] = useState("");
  const [shareTextEn, setShareTextEn] = useState("");
  const [shareTextMr, setShareTextMr] = useState("");
  const [shareLang, setShareLang] = useState<"en" | "mr">("en");
  const [copied, setCopied] = useState(false);

  const civicSignals = useMemo(
    () => signals.filter((s) => s.type === "civic_issue"),
    [signals]
  );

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

  const handleGenerateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || !description.trim()) {
      setFormError("Please enter both an approximate location and description.");
      return;
    }
    setFormError("");
    const draft = generateCivicDraft({
      category,
      location,
      description,
      priority,
    });
    setDraftTitle(draft.title);
    setDraftAction(draft.suggestedAction);
    setShareTextEn(draft.shareTextEn);
    setShareTextMr(draft.shareTextMr);
    setMode("review");
  };

  const handlePublish = () => {
    const newSignal: CommunitySignal = {
      id: `civic-${Date.now()}`,
      type: "civic_issue",
      title: draftTitle.trim() || `${category} near ${location.trim()}`,
      description: description.trim(),
      category,
      location: location.trim(),
      image: imageData,
      priority,
      suggestedAction: draftAction.trim(),
      shareTextEn,
      shareTextMr,
      status: "submitted",
      isDemo: false,
      createdAt: new Date(subDate).toISOString(),
    };
    addSignal(newSignal);
    setMode("published");
  };

  const handleCopy = async () => {
    const text = shareLang === "en" ? shareTextEn : shareTextMr;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cg-coral)]">
            <Megaphone className="w-4 h-4" />
            CivicSignal
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--cg-ink)] mt-1">
            See something? Turn it into action.
          </h1>
          <p className="text-sm text-[var(--cg-muted)] mt-1">
            Turn informal neighbourhood observations into structured, shareable
            community reports.
          </p>
        </div>

        {mode === "browse" ? (
          <button
            type="button"
            onClick={() => setMode("form")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--cg-coral)] text-white text-sm font-semibold hover:bg-[var(--cg-coral-hover)] transition-colors shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            Report an Issue
          </button>
        ) : (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--cg-border)] bg-white text-sm font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Reports
          </button>
        )}
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl bg-white border border-[var(--cg-border)] px-4 py-3 text-xs sm:text-sm text-[var(--cg-muted)]">
        <AlertCircle className="w-4 h-4 text-[var(--cg-teal)] shrink-0 mt-0.5" />
        <span>
          This creates a community-submitted report. It does not file an
          official municipal complaint.
        </span>
      </div>

      {mode === "browse" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {civicSignals.map((signal) => (
            <SignalCard key={signal.id} signal={signal} />
          ))}
        </div>
      )}

      {mode === "form" && (
        <form
          onSubmit={handleGenerateDraft}
          className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 sm:p-8 space-y-5 max-w-3xl"
        >
          <h2 className="font-heading text-xl font-bold text-[var(--cg-ink)]">
            Report a Public-Space Issue
          </h2>

          {formError && (
            <div className="rounded-xl bg-[var(--cg-coral)]/15 border border-[var(--cg-coral)]/30 px-4 py-3 text-sm text-[var(--cg-coral)]">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="civic-category"
                className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
              >
                Issue Category *
              </label>
              <select
                id="civic-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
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
                htmlFor="civic-date"
                className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
              >
                Submission Date
              </label>
              <input
                id="civic-date"
                type="date"
                value={subDate}
                onChange={(e) => setSubDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="civic-location"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Approximate Location *
            </label>
            <input
              id="civic-location"
              type="text"
              required
              placeholder="e.g., North Gate Walkway, Kamala Nehru Park"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div>
            <label
              htmlFor="civic-desc"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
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
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5">
              Community Priority
            </span>
            <div className="grid grid-cols-3 gap-2.5 max-w-sm">
              {(["low", "medium", "high"] as PriorityLevel[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-2 rounded-xl text-sm font-semibold capitalize border transition-colors ${
                    priority === p
                      ? "bg-[var(--cg-crimson)] text-white border-[var(--cg-crimson)]"
                      : "bg-[var(--cg-cream)]/50 text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)]/40"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5">
              Optional Photograph
            </label>
            {imageData ? (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageData}
                  alt="Issue preview"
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
                <Upload className="w-4 h-4 text-[var(--cg-coral)]" />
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
              className="px-5 py-2.5 rounded-xl bg-[var(--cg-coral)] text-white text-sm font-semibold hover:bg-[var(--cg-coral-hover)] transition-colors"
            >
              Review Suggested Report
            </button>
          </div>
        </form>
      )}

      {mode === "review" && (
        <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 sm:p-8 space-y-5 max-w-3xl">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-heading text-xl font-bold text-[var(--cg-ink)]">
              Suggested Report Structure
            </h2>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--cg-cream)] text-[var(--cg-muted)]">
              Template-generated &bull; Editable
            </span>
          </div>

          <div>
            <label
              htmlFor="draft-title"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Issue Title
            </label>
            <input
              id="draft-title"
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm font-semibold text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div>
            <label
              htmlFor="draft-action"
              className="block text-sm font-medium text-[var(--cg-ink)] mb-1.5"
            >
              Suggested Next Action
            </label>
            <textarea
              id="draft-action"
              rows={2}
              value={draftAction}
              onChange={(e) => setDraftAction(e.target.value)}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/50 px-3.5 py-2.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div className="rounded-2xl border border-[var(--cg-border)] p-4 space-y-3 bg-[var(--cg-cream)]/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                Share Text Preview
              </span>
              <div className="inline-flex rounded-lg bg-[var(--cg-cream)] p-0.5 border border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => setShareLang("en")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    shareLang === "en"
                      ? "bg-white text-[var(--cg-crimson)] shadow-xs"
                      : "text-[var(--cg-muted)]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setShareLang("mr")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    shareLang === "mr"
                      ? "bg-white text-[var(--cg-crimson)] shadow-xs"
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
              className="w-full rounded-xl border border-[var(--cg-border)] bg-white p-3 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
            />
          </div>

          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMode("form")}
              className="px-4 py-2.5 rounded-xl border border-[var(--cg-border)] text-sm font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
            >
              Edit Details
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="px-5 py-2.5 rounded-xl bg-[var(--cg-coral)] text-white text-sm font-semibold hover:bg-[var(--cg-coral-hover)] transition-colors"
            >
              Publish Report
            </button>
          </div>
        </div>
      )}

      {mode === "published" && (
        <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 sm:p-8 space-y-5 max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[var(--cg-teal)]/15 text-[var(--cg-crimson)] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold text-[var(--cg-ink)]">
                Report Published!
              </h2>
              <p className="text-sm text-[var(--cg-muted)]">
                Your report is live in CivicSignal and the Explore feed.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-muted)]">
                Ready to Share
              </span>
              <div className="inline-flex rounded-lg bg-white p-0.5 border border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => setShareLang("en")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    shareLang === "en"
                      ? "bg-[var(--cg-crimson)] text-white"
                      : "text-[var(--cg-muted)]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setShareLang("mr")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    shareLang === "mr"
                      ? "bg-[var(--cg-crimson)] text-white"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cg-crimson)] text-white text-sm font-semibold hover:bg-[var(--cg-crimson-deep)]"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--cg-border)] bg-white text-[var(--cg-ink)] text-sm font-semibold hover:bg-[var(--cg-cream)]"
                >
                  <Share2 className="w-4 h-4" /> Share
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl border border-[var(--cg-border)] text-sm font-semibold text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
            >
              Back to CivicSignal
            </button>
            <Link
              href="/explore"
              className="px-4 py-2.5 rounded-xl bg-[var(--cg-coral)] text-white text-sm font-semibold hover:bg-[var(--cg-coral-hover)]"
            >
              View in Explore Feed
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
