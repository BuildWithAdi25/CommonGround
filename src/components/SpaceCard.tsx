"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, MapPin, Bookmark } from "lucide-react";
import { OpenSpace } from "@/lib/types";
import { useSignals } from "./SignalContext";

const ACCESS_BADGE: Record<OpenSpace["accessType"], string> = {
  "Open Access": "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)]",
  Reservable: "bg-[var(--cg-coral)]/15 text-[var(--cg-crimson)]",
  "Request Based": "bg-[var(--cg-amber)]/20 text-[var(--cg-ink)]",
};

export function SpaceCard({ space }: { space: OpenSpace }) {
  const router = useRouter();
  const { preferences, toggleSaveSpace } = useSignals();
  const isSaved = preferences.savedSpaces.includes(space.id);

  return (
    <article
      onClick={() => router.push(`/spaces/${space.id}`)}
      className="group flex flex-col justify-between bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-crimson)] transition-colors overflow-hidden cursor-pointer"
    >
      {/* Editorial Color-Blocked Visual Header */}
      <div
        className="relative h-40 p-5 flex flex-col justify-between text-[var(--cg-cream)]"
        style={{ backgroundColor: space.accentColor }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-0.5 text-[11px] font-medium bg-black/25 backdrop-blur-xs">
            {space.category}
          </span>
          <div className="flex items-center gap-1.5">
            {space.isDemo && (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-white/20">
                Demo Listing
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSaveSpace(space.id);
              }}
              aria-label={isSaved ? `Unsave ${space.name}` : `Save ${space.name}`}
              aria-pressed={isSaved}
              className="p-1.5 bg-black/25 hover:bg-black/45 transition-colors cursor-pointer"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${isSaved ? "fill-current text-[var(--cg-amber)]" : ""}`}
              />
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1 text-xs opacity-90 mb-1">
            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {space.locality}, {space.city}
            </span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl leading-[0.92] tracking-tight">
            {space.name}
          </h3>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`px-2.5 py-0.5 text-xs font-semibold ${ACCESS_BADGE[space.accessType]}`}
            >
              {space.accessType}
            </span>
            <span className="text-xs font-medium text-[var(--cg-muted)]">
              {space.entryPrice}
            </span>
          </div>

          <p className="text-sm text-[var(--cg-muted)] line-clamp-2 leading-relaxed">
            {space.description}
          </p>

          <div className="flex items-center gap-1.5 text-xs text-[var(--cg-ink)]">
            <Clock className="w-3.5 h-3.5 text-[var(--cg-muted)]" aria-hidden="true" />
            <span>{space.openingHours}</span>
          </div>

          {/* Amenities & Accessibility Highlights */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {space.amenities.slice(0, 4).map((amenity) => (
              <span
                key={amenity}
                className="px-2 py-0.5 text-[11px] bg-[var(--cg-cream)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              >
                {amenity}
              </span>
            ))}
            {space.amenities.length > 4 && (
              <span className="px-2 py-0.5 text-[11px] text-[var(--cg-muted)]">
                +{space.amenities.length - 4} more
              </span>
            )}
          </div>
        </div>

        <Link
          href={`/spaces/${space.id}`}
          className="pt-3 border-t border-[var(--cg-border)] flex items-center justify-between font-display text-lg text-[var(--cg-crimson)] group-hover:text-[var(--cg-coral)] transition-colors"
        >
          <span>EXPLORE SPACE</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </article>
  );
}
