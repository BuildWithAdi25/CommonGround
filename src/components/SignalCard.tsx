"use client";

import React from "react";
import { MapPin, Calendar, Trees, Megaphone, ArrowUpRight } from "lucide-react";
import { CommunitySignal } from "@/lib/types";
import { useSignals } from "./SignalContext";

const STATUS_BADGE: Record<
  CommunitySignal["status"],
  { label: string; classes: string }
> = {
  submitted: {
    label: "Submitted",
    classes: "bg-[#7599A3]/15 text-[#4C6D76]",
  },
  needs_review: {
    label: "Needs Review",
    classes: "bg-[#D99B45]/15 text-[#9E6B1E]",
  },
  resolved: {
    label: "Resolved",
    classes: "bg-[#55876B]/15 text-[#244D3A]",
  },
};

const PRIORITY_BADGE: Record<string, string> = {
  low: "bg-[#F7F4EC] text-[#778078] border-[#E7E3DA]",
  medium: "bg-[#D99B45]/12 text-[#9E6B1E] border-[#D99B45]/30",
  high: "bg-[#D97951]/15 text-[#B55833] border-[#D97951]/30",
};

export function SignalCard({ signal }: { signal: CommunitySignal }) {
  const { setSelectedSignal } = useSignals();
  const statusInfo = STATUS_BADGE[signal.status];
  const formattedDate = new Date(signal.createdAt).toLocaleDateString("en-IN", {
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
      className="group flex flex-col justify-between bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 text-left transition-colors hover:border-[var(--cg-crimson)] cursor-pointer"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                signal.type === "observation"
                  ? "bg-[#244D3A]/10 text-[#244D3A]"
                  : "bg-[#D97951]/15 text-[#B55833]"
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
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#8B8B8B]/15 text-[#5C5C5C]">
                Sample
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#244D3A]/10 text-[#244D3A]">
                Community
              </span>
            )}
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.classes}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[var(--cg-ink)] group-hover:text-[var(--cg-crimson)] transition-colors line-clamp-2">
          {signal.title}
        </h3>

        <p className="mt-1.5 text-sm text-[#778078] line-clamp-2 leading-relaxed">
          {signal.description || "No additional notes."}
        </p>

        {signal.type === "observation" && signal.attributes && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-[#F7F4EC] border border-[#E7E3DA] text-xs text-[#202923]">
              Path: {signal.attributes.path_surface}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#F7F4EC] border border-[#E7E3DA] text-xs text-[#202923]">
              Shade: {signal.attributes.shade}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#F7F4EC] border border-[#E7E3DA] text-xs text-[#202923]">
              Seating: {signal.attributes.seating}
            </span>
          </div>
        )}

        {signal.type === "civic_issue" && signal.priority && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#778078]">{signal.category}</span>
            <span
              className={`px-2 py-0.5 rounded-md border text-xs font-medium capitalize ${
                PRIORITY_BADGE[signal.priority] ?? PRIORITY_BADGE.low
              }`}
            >
              {signal.priority} priority
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[#E7E3DA] flex items-center justify-between text-xs text-[#778078]">
        <span className="inline-flex items-center gap-1 truncate max-w-[65%]">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-[#244D3A]" aria-hidden="true" />
          <span className="truncate">{signal.location}</span>
        </span>
        <span className="inline-flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {formattedDate}
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#244D3A] opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}
