"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { CommunitySignal } from "@/lib/types";

interface SignalDetailModalProps {
  signal: CommunitySignal;
  onClose: () => void;
}

const STATUS_STYLES: Record<
  CommunitySignal["status"],
  { label: string; bg: string; text: string }
> = {
  submitted: {
    label: "Submitted",
    bg: "bg-[#7599A3]/15",
    text: "text-[#4C6D76]",
  },
  needs_review: {
    label: "Needs Review",
    bg: "bg-[#D99B45]/15",
    text: "text-[#9E6B1E]",
  },
  resolved: {
    label: "Resolved",
    bg: "bg-[#55876B]/15",
    text: "text-[#244D3A]",
  },
};

export function SignalDetailModal({ signal, onClose }: SignalDetailModalProps) {
  const [shareLang, setShareLang] = useState<"en" | "mr">("en");
  const [copied, setCopied] = useState(false);

  const statusInfo = STATUS_STYLES[signal.status];
  const formattedDate = new Date(signal.createdAt).toLocaleDateString("en-IN", {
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
      // Fallback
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#202923]/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white border border-[#E7E3DA] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white/95 backdrop-blur-xs px-5 py-4 border-b border-[#E7E3DA]">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                signal.type === "observation"
                  ? "bg-[#244D3A]/10 text-[#244D3A]"
                  : "bg-[#D97951]/15 text-[#B55833]"
              }`}
            >
              {signal.type === "observation" ? (
                <Trees className="w-3.5 h-3.5" />
              ) : (
                <Megaphone className="w-3.5 h-3.5" />
              )}
              {signal.type === "observation" ? "Parkability" : "CivicSignal"}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.text}`}
            >
              {statusInfo.label}
            </span>
            {signal.isDemo && (
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#8B8B8B]/15 text-[#5C5C5C]">
                Sample
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-2 rounded-full text-[#778078] hover:text-[#202923] hover:bg-[#F7F4EC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <h2
              id="detail-modal-title"
              className="text-xl sm:text-2xl font-bold text-[#202923] leading-snug"
            >
              {signal.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#778078]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#244D3A]" />
                {signal.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {formattedDate}
              </span>
              {signal.priority && (
                <span className="inline-flex items-center gap-1.5 capitalize font-medium text-[#202923]">
                  Priority: {signal.priority}
                </span>
              )}
            </div>
          </div>

          {signal.image && (
            <div className="overflow-hidden rounded-xl border border-[#E7E3DA] bg-[#F7F4EC]">
              <img
                src={signal.image}
                alt={signal.title}
                className="w-full max-h-72 object-cover"
              />
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#778078] mb-1.5">
              Description
            </h3>
            <p className="text-[#202923] leading-relaxed text-sm sm:text-base">
              {signal.description || "No additional notes provided."}
            </p>
          </div>

          {signal.type === "observation" && signal.attributes && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#778078] mb-2.5">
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
                    className="rounded-xl bg-[#F7F4EC] border border-[#E7E3DA] p-2.5"
                  >
                    <div className="text-[11px] text-[#778078]">{label}</div>
                    <div className="text-sm font-semibold text-[#202923] mt-0.5">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {signal.type === "civic_issue" && signal.suggestedAction && (
            <div className="rounded-xl bg-[#F7F4EC] border border-[#E7E3DA] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#244D3A] mb-1">
                Suggested Next Action
              </h3>
              <p className="text-sm text-[#202923]">{signal.suggestedAction}</p>
            </div>
          )}

          {signal.type === "civic_issue" &&
            (signal.shareTextEn || signal.shareTextMr) && (
              <div className="rounded-xl border border-[#E7E3DA] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#778078]">
                    Shareable Community Message
                  </span>
                  <div className="inline-flex rounded-lg bg-[#F7F4EC] p-0.5 border border-[#E7E3DA]">
                    <button
                      type="button"
                      onClick={() => setShareLang("en")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        shareLang === "en"
                          ? "bg-white text-[#244D3A] shadow-xs"
                          : "text-[#778078] hover:text-[#202923]"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareLang("mr")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        shareLang === "mr"
                          ? "bg-white text-[#244D3A] shadow-xs"
                          : "text-[#778078] hover:text-[#202923]"
                      }`}
                    >
                      मराठी
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-[#202923] bg-[#F7F4EC] rounded-lg p-3 border border-[#E7E3DA]">
                  {activeShareText}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#244D3A] text-white text-sm font-medium hover:bg-[#183B2D] transition-colors"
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E7E3DA] bg-white text-[#202923] text-sm font-medium hover:bg-[#F7F4EC] transition-colors"
                    >
                      <Share2 className="w-4 h-4" /> Share
                    </button>
                  )}
                </div>
              </div>
            )}

          <div className="flex items-start gap-2 rounded-xl bg-[#F7F4EC] px-3.5 py-3 text-xs text-[#778078]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#7599A3]" />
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
