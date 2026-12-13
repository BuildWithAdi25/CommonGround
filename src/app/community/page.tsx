"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Megaphone, Radio, Search, Trees } from "lucide-react";
import { SignalStatus, SignalType } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";

export default function CommunityPage() {
  const { signals, spaces, liveConnected } = useSignals();
  const [typeFilter, setTypeFilter] = useState<SignalType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<SignalStatus | "all">("all");
  const [spaceFilter, setSpaceFilter] = useState<string>("");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const targetSpace = spaceFilter
      ? spaces.find((sp) => sp.id === spaceFilter)
      : undefined;

    return signals.filter((s) => {
      if (typeFilter !== "all" && s.type !== typeFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (spaceFilter) {
        const matchesId = s.spaceId === spaceFilter;
        const matchesName =
          targetSpace &&
          s.location
            .toLowerCase()
            .includes(targetSpace.name.toLowerCase().split(" ")[0]);
        if (!matchesId && !matchesName) return false;
      }
      if (q) {
        const text =
          `${s.title} ${s.description} ${s.location} ${s.category}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [signals, spaces, typeFilter, statusFilter, spaceFilter, query]);

  const obsCount = signals.filter((s) => s.type === "observation").length;
  const civicCount = signals.filter((s) => s.type === "civic_issue").length;
  const resolvedCount = signals.filter((s) => s.status === "resolved").length;

  const parkHref = spaceFilter
    ? `/parkability?new=1&spaceId=${encodeURIComponent(spaceFilter)}`
    : "/parkability?new=1";
  const civicHref = spaceFilter
    ? `/civicsignal?new=1&spaceId=${encodeURIComponent(spaceFilter)}`
    : "/civicsignal?new=1";

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      <section className="bg-[var(--cg-amber)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-12 border-b border-black/15">
        <div className="max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono uppercase tracking-widest opacity-85">
              <span>Parkability &amp; CivicSignal Feed</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[var(--cg-ink)] text-[var(--cg-cream)]">
                <Radio
                  className={`w-3 h-3 ${liveConnected ? "text-[var(--cg-coral)]" : "opacity-50"}`}
                  aria-hidden="true"
                />
                {liveConnected ? "LIVE STREAM" : "SYNCED"}
              </span>
            </div>
            <h1 className="font-display text-5xl sm:text-7xl leading-[0.88]">
              COMMUNITY
            </h1>
            <p className="font-editorial italic text-lg sm:text-xl max-w-2xl opacity-90">
              Browse community-contributed comfort observations and civic issue
              reports across global open spaces.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={parkHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-display text-base tracking-wide hover:bg-[var(--cg-teal)] transition-colors"
            >
              <Trees className="w-4 h-4" /> + ADD OBSERVATION
            </Link>
            <Link
              href={civicHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-base tracking-wide hover:bg-[var(--cg-crimson-deep)] transition-colors"
            >
              <Megaphone className="w-4 h-4" /> + REPORT ISSUE
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-10 space-y-8">
        {/* Quick Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4">
            <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
              Total Signals
            </div>
            <div className="font-display text-3xl text-[var(--cg-ink)] mt-1">
              {signals.length}
            </div>
          </div>
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4">
            <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
              Parkability Notes
            </div>
            <div className="font-display text-3xl text-[var(--cg-teal)] mt-1">
              {obsCount}
            </div>
          </div>
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4">
            <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
              Civic Reports
            </div>
            <div className="font-display text-3xl text-[var(--cg-crimson)] mt-1">
              {civicCount}
            </div>
          </div>
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4">
            <div className="text-[11px] font-mono uppercase text-[var(--cg-muted)]">
              Resolved
            </div>
            <div className="font-display text-3xl text-[#2D6A4F] mt-1">
              {resolvedCount}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: "all", label: "All" },
                { value: "observation", label: "Parkability" },
                { value: "civic_issue", label: "CivicSignal" },
              ] as const
            ).map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className={`px-3 py-1.5 text-xs font-medium cursor-pointer border ${
                  typeFilter === t.value
                    ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                    : "bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[var(--cg-border)]"
                }`}
              >
                {t.label}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as SignalStatus | "all")
              }
              aria-label="Filter by status"
              className="px-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="needs_review">Needs Review</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={spaceFilter}
              onChange={(e) => setSpaceFilter(e.target.value)}
              aria-label="Filter by open space"
              className="px-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs max-w-[220px]"
            >
              <option value="">All Spaces</option>
              {spaces.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reports..."
              aria-label="Search community reports"
              className="w-full pl-9 pr-3 py-1.5 bg-[var(--cg-cream)] border border-[var(--cg-border)] text-xs"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] p-10 text-center space-y-3">
            <p className="font-display text-2xl text-[var(--cg-ink)]">
              NO COMMUNITY SIGNALS MATCH
            </p>
            <p className="text-sm text-[var(--cg-muted)]">
              Try clearing your filters or submit a new observation or civic
              report.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((sig) => (
              <SignalCard key={sig.id} signal={sig} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
