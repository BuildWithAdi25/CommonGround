"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Bookmark, Clock, MapPin, Users } from "lucide-react";
import { OpenSpace } from "@/lib/types";
import { formatMoney } from "@/lib/plansData";
import { getSpaceImage } from "@/lib/spaceVisuals";
import { useSignals } from "./SignalContext";

const ACCESS_BADGE: Record<OpenSpace["accessType"], string> = {
  "Open Access":
    "bg-[var(--cg-teal)]/15 text-[var(--cg-teal)] border border-[var(--cg-teal)]/35",
  Reservable:
    "bg-[var(--cg-coral)]/18 text-[var(--cg-crimson)] border border-[var(--cg-coral)]/45",
  "Request Based":
    "bg-[var(--cg-amber)]/25 text-[var(--cg-ink)] border border-[var(--cg-amber)]/55",
};

export function SpaceCard({
  space,
  dateBadge,
}: {
  space: OpenSpace;
  dateBadge?: string;
}) {
  const { preferences, toggleSaveSpace } = useSignals();
  const isSaved = preferences.savedSpaces.includes(space.id);
  const imageSrc = getSpaceImage(space);

  const capacity = Math.max(1, space.capacity || 100);
  const currentOccupancy = Math.max(0, space.currentOccupancy || 0);
  const occupancyPct = Math.min(
    100,
    Math.round((currentOccupancy / capacity) * 100)
  );

  const occupancyTone =
    occupancyPct >= 85
      ? "bg-[var(--cg-crimson)]"
      : occupancyPct >= 60
        ? "bg-[var(--cg-amber)]"
        : "bg-[var(--cg-teal)]";

  const priceLabel = space.pricing?.isFreeEntry
    ? "Free"
    : space.pricing?.dayPassPrice > 0 && space.pricing?.baseSlotPrice > 0
      ? `${formatMoney(space.pricing.dayPassPrice, space.pricing.currency)} pass · ${formatMoney(space.pricing.baseSlotPrice, space.pricing.currency)} slot`
      : space.pricing?.baseSlotPrice > 0
        ? `${formatMoney(space.pricing.baseSlotPrice, space.pricing.currency)} slot`
        : space.entryPrice;

  return (
    <article className="group flex flex-col justify-between bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] hover:border-[var(--cg-crimson)] transition-colors overflow-hidden min-w-0">
      {/* Editorial Photographic Header */}
      <div
        className="relative h-52 p-5 flex flex-col justify-between text-[var(--cg-cream)] overflow-hidden border-b-[1.5px] border-[var(--cg-ink)]"
        style={{ backgroundColor: space.accentColor || "#7A0404" }}
      >
        <Image
          src={imageSrc}
          alt={space.name}
          fill
          loading="eager"
          unoptimized={
            imageSrc.startsWith("data:") || imageSrc.startsWith("blob:")
          }
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111111]/90 via-[#111111]/40 to-[#7A0404]/30"
        />

        <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
          <span className="px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#111111]/80 border border-white/20 text-[var(--cg-cream)] truncate">
            {space.category}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {space.listingStatus === "paused" && (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[var(--cg-ink)] text-[var(--cg-amber)] border border-[var(--cg-amber)]/40">
                Paused
              </span>
            )}
            {space.verificationStatus === "Verified Operator" ? (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[#111111]/80 text-emerald-300 border border-emerald-400/40">
                Verified Host
              </span>
            ) : (
              space.isDemo && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[#111111]/75 text-[var(--cg-cream)] border border-white/20">
                  Demo Listing
                </span>
              )
            )}
            <button
              type="button"
              onClick={() => toggleSaveSpace(space.id)}
              aria-label={isSaved ? `Unsave ${space.name}` : `Save ${space.name}`}
              aria-pressed={isSaved}
              className="p-1.5 bg-[#111111]/75 border border-white/20 hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors cursor-pointer"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${isSaved ? "fill-current text-[var(--cg-amber)]" : ""}`}
              />
            </button>
          </div>
        </div>

        <Link
          href={`/spaces/${space.id}`}
          className="relative z-10 block group/title min-w-0"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono opacity-95 mb-1 min-w-0">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin
                className="w-3 h-3 shrink-0 text-[var(--cg-coral)]"
                aria-hidden="true"
              />
              <span className="truncate">
                {space.locality}, {space.city}
                {space.country ? `, ${space.country}` : ""}
              </span>
            </span>
            {space.coordinates && (
              <span className="font-mono text-[10px] opacity-80 shrink-0 hidden sm:inline">
                {space.coordinates.lat.toFixed(2)}°,{" "}
                {space.coordinates.lng.toFixed(2)}°
              </span>
            )}
          </div>
          <h3 className="font-display text-2xl sm:text-3xl leading-[0.9] tracking-tight text-[var(--cg-cream)] group-hover/title:text-[var(--cg-coral)] transition-colors break-words">
            {space.name}
          </h3>
        </Link>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`px-2.5 py-0.5 text-[11px] font-mono uppercase font-semibold ${ACCESS_BADGE[space.accessType]}`}
            >
              {space.accessType}
            </span>
            <span className="text-xs font-mono font-semibold text-[var(--cg-ink)]">
              {priceLabel}
            </span>
          </div>

          {/* Live Occupancy Meter */}
          <div className="bg-[var(--cg-cream)] border border-[var(--cg-ink)]/20 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-[var(--cg-ink)] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Users className="w-3 h-3 text-[var(--cg-muted)]" />
                Live: {currentOccupancy}/{capacity}
              </span>
              <span className="text-[var(--cg-muted)]">{occupancyPct}% full</span>
            </div>
            <div className="h-1.5 w-full bg-black/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${occupancyTone}`}
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>

          {dateBadge && (
            <p className="text-[11px] font-mono text-[var(--cg-teal)] bg-[var(--cg-teal)]/10 border border-[var(--cg-teal)]/30 px-2.5 py-1">
              {dateBadge}
            </p>
          )}

          <p className="text-sm text-[var(--cg-muted)] line-clamp-2 leading-relaxed">
            {space.description}
          </p>

          <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--cg-ink)]">
            <Clock
              className="w-3.5 h-3.5 text-[var(--cg-crimson)] shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">{space.openingHours}</span>
          </div>

          {/* Amenities */}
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
              <span className="px-2 py-0.5 text-[11px] font-mono text-[var(--cg-muted)]">
                +{space.amenities.length - 4} more
              </span>
            )}
          </div>
        </div>

        <Link
          href={`/spaces/${space.id}`}
          data-cursor="OPEN"
          className="pt-3 border-t border-[var(--cg-ink)]/15 flex items-center justify-between font-display text-lg text-[var(--cg-crimson)] group-hover:text-[var(--cg-coral)] transition-colors"
        >
          <span>EXPLORE SPACE</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
        </Link>
      </div>
    </article>
  );
}
