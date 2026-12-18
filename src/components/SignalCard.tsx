"use client";

import React from "react";
import { MapPin, Calendar, Trees, Megaphone, ArrowRight } from "lucide-react";
import { CommunitySignal } from "@/lib/types";
import { useSignals } from "./SignalContext";

const STATUS_BADGE: Record<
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
      "bg-[var(--cg-amber)]/25 text-[var(--cg-ink)] border border-[var(--cg-amber)]",
  },
  resolved: {
    label: "Resolved",
    classes:
      "bg-[#2D6A4F]/15 text-[#2D6A4F] border border-[#2D6A4F]/40",
  },
};

const PRIORITY_BADGE: Record<string, string> = {
  low: "bg-[var(--cg-cream)] text-[var(--cg-muted)] border-[var(--cg-border)]",
  medium: "bg-[var(--cg-amber)]/20 text-[var(--cg-ink)] border-[var(--cg-amber)]",
  high: "bg-[var(--cg-coral)]/20 text-[var(--cg-crimson)] border-[var(--cg-coral)]",
};

export function SignalCard({ signal }: { signal: CommunitySignal }) {
  const { setSelectedSignal } = useSignals();
  const statusInfo = STATUS_BADGE[signal.status];
  const formattedDate = new Date(signal.createdAt).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <article
      onClick={() => setSelectedSignal(signal)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelectedSignal(signal);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View signal: ${signal.title}`}
      className="group flex flex-col justify-between bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-5 text-left transition-colors hover:border-[var(--cg-crimson)] cursor-pointer min-w-0"
    >
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono uppercase tracking-wider border ${
                signal.type === "observation"
                  ? "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border-[var(--cg-teal)]/40"
                  : "bg-[var(--cg-coral)]/18 text-[var(--cg-crimson)] border-[var(--cg-coral)]/50"
              }`}
            >
              {signal.type === "observation" ? (
                <Trees className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Megaphone className="w-3 h-3" aria-hidden="true" />
              )}
              {signal.type === "observation" ? "Parkability" : "CivicSignal"}
            </span>
            {signal.isDemo ? (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[var(--cg-cream)] text-[var(--cg-muted)] border border-[var(--cg-border)]">
                Sample
              </span>
            ) : (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[var(--cg-crimson)] text-[var(--cg-cream)] border border-[var(--cg-crimson)]">
                Community
              </span>
            )}
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider ${statusInfo.classes}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <h3 className="font-display text-xl sm:text-2xl leading-[0.96] text-[var(--cg-ink)] group-hover:text-[var(--cg-crimson)] transition-colors line-clamp-2 break-words">
          {signal.title}
        </h3>

        <p className="mt-2 text-sm text-[var(--cg-muted)] line-clamp-2 leading-relaxed">
          {signal.description || "No additional notes."}
        </p>

        {signal.type === "observation" && signal.attributes && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)]">
              Path: {signal.attributes.path_surface}
            </span>
            <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)]">
              Shade: {signal.attributes.shade}
            </span>
            <span className="px-2 py-0.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)]">
              Seating: {signal.attributes.seating}
            </span>
          </div>
        )}

        {signal.type === "civic_issue" && signal.priority && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono uppercase text-[var(--cg-muted)]">
              {signal.category}
            </span>
            <span
              className={`px-2 py-0.5 border text-[11px] font-mono uppercase tracking-wider ${
                PRIORITY_BADGE[signal.priority] ?? PRIORITY_BADGE.low
              }`}
            >
              {signal.priority} priority
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--cg-border)] flex items-center justify-between gap-2 text-xs font-mono text-[var(--cg-muted)]">
        <span className="inline-flex items-center gap-1.5 truncate min-w-0">
          <MapPin
            className="w-3.5 h-3.5 shrink-0 text-[var(--cg-crimson)]"
            aria-hidden="true"
          />
          <span className="truncate">{signal.location}</span>
        </span>
        <span className="inline-flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {formattedDate}
          </span>
          <ArrowRight
            className="w-4 h-4 text-[var(--cg-crimson)] transition-transform duration-200 group-hover:translate-x-1.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </article>
  );
}
