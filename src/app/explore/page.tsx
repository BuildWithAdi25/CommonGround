"use client";

import React, { useMemo, useState } from "react";
import { Compass } from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import { NEIGHBOURHOOD_NAME, SignalStatus } from "@/lib/types";

const PRIORITY_WEIGHT: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export default function ExplorePage() {
  const { signals } = useSignals();
  const [typeFilter, setTypeFilter] = useState<
    "all" | "observation" | "civic_issue"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SignalStatus>("all");
  const [sortBy, setSortBy] = useState<"recent" | "priority">("recent");

  const categories = useMemo(() => {
    const set = new Set(signals.map((s) => s.category));
    return Array.from(set);
  }, [signals]);

  const filtered = useMemo(() => {
    return signals
      .filter((s) => {
        if (typeFilter !== "all" && s.type !== typeFilter) return false;
        if (categoryFilter !== "all" && s.category !== categoryFilter)
          return false;
        if (statusFilter !== "all" && s.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "priority") {
          const pa = a.priority ? PRIORITY_WEIGHT[a.priority] ?? 0 : 0;
          const pb = b.priority ? PRIORITY_WEIGHT[b.priority] ?? 0 : 0;
          if (pb !== pa) return pb - pa;
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
  }, [signals, typeFilter, categoryFilter, statusFilter, sortBy]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cg-teal)]">
          <Compass className="w-4 h-4" />
          Explore
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--cg-ink)] mt-1">
          Shared Community Feed
        </h1>
        <p className="text-sm text-[var(--cg-muted)] mt-1">
          Parkability observations and CivicSignal reports across{" "}
          {NEIGHBOURHOOD_NAME}.
        </p>
      </div>

      {/* Filters & Sorting */}
      <div className="rounded-2xl bg-white border border-[var(--cg-border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All" },
            { id: "observation", label: "Parkability" },
            { id: "civic_issue", label: "CivicSignal" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setTypeFilter(tab.id as "all" | "observation" | "civic_issue")
              }
              className={`px-3.5 py-1.5 rounded-xl text-sm font-medium transition-colors ${
                typeFilter === tab.id
                  ? "bg-[var(--cg-crimson)] text-white"
                  : "bg-[var(--cg-cream)] text-[var(--cg-ink)] hover:bg-[var(--cg-cream)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/60 px-3 py-1.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | SignalStatus)
            }
            className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/60 px-3 py-1.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="needs_review">Needs Review</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            aria-label="Sort signals"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "recent" | "priority")
            }
            className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-cream)]/60 px-3 py-1.5 text-sm text-[var(--cg-ink)] focus:outline-2 focus:outline-[var(--cg-crimson)]"
          >
            <option value="recent">Recently submitted</option>
            <option value="priority">Priority (High first)</option>
          </select>
        </div>
      </div>

      {/* Feed Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[var(--cg-border)] p-8 text-center space-y-2">
          <p className="font-semibold text-[var(--cg-ink)]">
            No matching signals found.
          </p>
          <p className="text-sm text-[var(--cg-muted)]">
            Try adjusting your filters to see more community entries.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((signal) => (
            <SignalCard key={signal.id} signal={signal} />
          ))}
        </div>
      )}
    </div>
  );
}
