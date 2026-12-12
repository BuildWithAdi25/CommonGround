"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Megaphone, Search, Trees } from "lucide-react";
import { SignalStatus, SignalType } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";

export default function CommunityPage() {
  const { signals } = useSignals();
  const [typeFilter, setTypeFilter] = useState<SignalType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<SignalStatus | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return signals.filter((s) => {
      if (typeFilter !== "all" && s.type !== typeFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (q) {
        const text =
          `${s.title} ${s.description} ${s.location} ${s.category}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [signals, typeFilter, statusFilter, query]);

  return (
    <div className="min-h-screen bg-[var(--cg-cream)]">
      <section className="bg-[var(--cg-amber)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-mono uppercase tracking-widest opacity-75">
              Parkability & CivicSignal Feed
            </p>
            <h1 className="font-display text-5xl sm:text-7xl leading-[0.88]">
              COMMUNITY
            </h1>
            <p className="text-sm sm:text-base max-w-2xl opacity-85">
              Browse community-contributed comfort observations and civic issue
              reports across open spaces.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/parkability?new=1"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-display text-base tracking-wide"
            >
              <Trees className="w-4 h-4" /> + ADD OBSERVATION
            </Link>
            <Link
              href="/civicsignal?new=1"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-base tracking-wide"
            >
              <Megaphone className="w-4 h-4" /> + REPORT ISSUE
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-10 space-y-8">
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

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sig) => (
            <SignalCard key={sig.id} signal={sig} />
          ))}
        </div>
      </div>
    </div>
  );
}
