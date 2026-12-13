"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  X,
  MapPin,
  Calendar,
  Check,
  Copy,
  Share2,
  Trees,
  Megaphone,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { CommunitySignal, SignalStatus } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";

interface SignalDetailModalProps {
  signal: CommunitySignal;
  onClose: () => void;
}

const STATUS_STYLES: Record<
  CommunitySignal["status"],
  { label: string; classes: string }
> = {
  submitted: {
    label: "Submitted",
    classes:
      "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border border-[var(--cg-teal)]/40",
  },
  needs_review: {
    label: "Needs Review",
    classes:
      "bg-[var(--cg-amber)]/20 text-[var(--cg-ink)] border border-[var(--cg-amber)]",
  },
  resolved: {
    label: "Resolved",
    classes: "bg-[#2D6A4F]/15 text-[#2D6A4F] border border-[#2D6A4F]/40",
  },
};

const STATUS_OPTIONS: { value: SignalStatus; label: string }[] = [
  { value: "submitted", label: "Submitted" },
  { value: "needs_review", label: "Needs Review" },
  { value: "resolved", label: "Resolved" },
];

export function SignalDetailModal({ signal, onClose }: SignalDetailModalProps) {
  const { user, spaces, updateSignalLocal, setSelectedSignal } = useSignals();
  const [shareLang, setShareLang] = useState<"en" | "mr">("en");
  const [copied, setCopied] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const canTriage = user?.role === "operator" || user?.role === "admin";
  const linkedSpace = signal.spaceId
    ? spaces.find((s) => s.id === signal.spaceId)
    : undefined;

  const statusInfo = STATUS_STYLES[signal.status];
  const formattedDate = new Date(signal.createdAt).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const activeShareText =
    shareLang === "en" ? signal.shareTextEn : signal.shareTextMr;

  const handleCopy = async () => {
    if (!activeShareText) return;
    try {
      await navigator.clipboard.writeText(activeShareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!activeShareText || typeof navigator === "undefined" || !navigator.share)
      return;
    try {
      await navigator.share({
        title: signal.title,
        text: activeShareText,
      });
    } catch {
      // User cancelled or unsupported
    }
  };

  const handleStatusChange = async (nextStatus: SignalStatus) => {
    if (!canTriage || nextStatus === signal.status) return;
    setUpdatingStatus(true);
    setStatusError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/signals/${encodeURIComponent(signal.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        signal?: CommunitySignal;
        error?: string;
      };
      if (!res.ok || !data.signal) {
        setStatusError(data.error || "Failed to update signal status.");
        return;
      }
      updateSignalLocal(data.signal);
      setSelectedSignal(data.signal);
      setStatusMessage(`Status updated to ${STATUS_STYLES[nextStatus].label}.`);
    } catch {
      setStatusError("Network error while updating signal status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--cg-ink)]/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[var(--cg-surface)] px-5 py-4 border-b border-[var(--cg-border)]">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-mono uppercase tracking-wider border ${
                signal.type === "observation"
                  ? "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border-[var(--cg-teal)]/30"
                  : "bg-[var(--cg-coral)]/15 text-[var(--cg-crimson)] border-[var(--cg-coral)]/40"
              }`}
            >
              {signal.type === "observation" ? (
                <Trees className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {signal.type === "observation" ? "Parkability" : "CivicSignal"}
            </span>
            <span
              className={`px-2.5 py-0.5 text-xs font-mono uppercase tracking-wider ${statusInfo.classes}`}
            >
              {statusInfo.label}
            </span>
            {signal.isDemo && (
              <span className="px-2.5 py-0.5 text-xs font-mono uppercase tracking-wider bg-[var(--cg-cream)] text-[var(--cg-muted)] border border-[var(--cg-border)]">
                Sample
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-2 text-[var(--cg-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-cream)] border border-transparent hover:border-[var(--cg-border)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <h2
              id="detail-modal-title"
              className="font-display text-2xl sm:text-3xl text-[var(--cg-ink)] leading-tight"
            >
              {signal.title}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[var(--cg-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[var(--cg-crimson)]" aria-hidden="true" />
                {signal.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                {formattedDate}
              </span>
              {signal.priority && (
                <span className="inline-flex items-center gap-1.5 font-mono uppercase text-xs text-[var(--cg-ink)] bg-[var(--cg-cream)] border border-[var(--cg-border)] px-2 py-0.5">
                  Priority: {signal.priority}
                </span>
              )}
            </div>
            {linkedSpace && (
              <div className="mt-2">
                <Link
                  href={`/spaces/${linkedSpace.id}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)] underline underline-offset-4 hover:text-[var(--cg-coral)]"
                >
                  Space: {linkedSpace.name} ({linkedSpace.city})
                </Link>
              </div>
            )}
          </div>

          {signal.image && (
            <div className="overflow-hidden border border-[var(--cg-border)] bg-[var(--cg-cream)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={signal.image}
                alt={signal.title}
                className="w-full max-h-72 object-cover"
              />
            </div>
          )}

          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)] mb-1.5">
              Description
            </h3>
            <p className="text-[var(--cg-ink)] leading-relaxed text-sm sm:text-base">
              {signal.description || "No additional notes provided."}
            </p>
          </div>

          {signal.type === "observation" && signal.attributes && (
            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)] mb-2.5">
                Comfort &amp; Accessibility Attributes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  ["Path Surface", signal.attributes.path_surface],
                  ["Steps / Curb", signal.attributes.steps_or_curb],
                  ["Path Width", signal.attributes.path_width],
                  ["Seating", signal.attributes.seating],
                  ["Shade", signal.attributes.shade],
                  ["Water", signal.attributes.water],
                  ["Toilets", signal.attributes.toilets],
                  ["Obstruction", signal.attributes.obstruction],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-[var(--cg-cream)] border border-[var(--cg-border)] p-2.5"
                  >
                    <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
                      {label}
                    </div>
                    <div className="text-sm font-semibold text-[var(--cg-ink)] mt-0.5">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {signal.type === "civic_issue" && signal.suggestedAction && (
            <div className="bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)] mb-1">
                Suggested Next Action
              </h3>
              <p className="text-sm text-[var(--cg-ink)]">{signal.suggestedAction}</p>
            </div>
          )}

          {signal.type === "civic_issue" &&
            (signal.shareTextEn || signal.shareTextMr) && (
              <div className="border border-[var(--cg-border)] bg-[var(--cg-cream)]/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-mono uppercase tracking-wider text-[var(--cg-muted)]">
                    Shareable Community Message
                  </span>
                  <div className="inline-flex bg-[var(--cg-cream)] p-0.5 border border-[var(--cg-border)]">
                    <button
                      type="button"
                      onClick={() => setShareLang("en")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        shareLang === "en"
                          ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                          : "text-[var(--cg-muted)] hover:text-[var(--cg-ink)]"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareLang("mr")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        shareLang === "mr"
                          ? "bg-[var(--cg-ink)] text-[var(--cg-cream)]"
                          : "text-[var(--cg-muted)] hover:text-[var(--cg-ink)]"
                      }`}
                    >
                      मराठी
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-[var(--cg-ink)] bg-[var(--cg-surface)] p-3 border border-[var(--cg-border)]">
                  {activeShareText}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-crimson-deep)] transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" /> Copied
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] text-xs font-mono uppercase tracking-wider hover:bg-[var(--cg-cream)] transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" /> Share
                    </button>
                  )}
                </div>
              </div>
            )}

          {canTriage && (
            <div className="border-2 border-[var(--cg-ink)] bg-[var(--cg-cream)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--cg-crimson)]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Operator / Admin Triage
                </div>
                <span className="text-[11px] font-mono text-[var(--cg-muted)]">
                  Role: {user?.role}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((opt) => {
                  const isActive = signal.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={updatingStatus || isActive}
                      onClick={() => handleStatusChange(opt.value)}
                      className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors ${
                        isActive
                          ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                          : "bg-[var(--cg-surface)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-crimson)] cursor-pointer disabled:opacity-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {statusError && (
                <p className="text-xs text-[var(--cg-crimson)] font-medium">
                  {statusError}
                </p>
              )}
              {statusMessage && (
                <p className="text-xs text-[#2D6A4F] font-medium">
                  {statusMessage}
                </p>
              )}
            </div>
          )}

          <div className="flex items-start gap-2 bg-[var(--cg-cream)] border border-[var(--cg-border)] px-3.5 py-3 text-xs text-[var(--cg-muted)]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[var(--cg-teal)]"
              aria-hidden="true"
            />
            <span>
              {signal.type === "observation"
                ? "Community observations, not an accessibility or safety certification. Conditions can change."
                : "This creates a community-submitted report. It does not file an official municipal complaint."}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
