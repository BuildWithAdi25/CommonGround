"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Play } from "lucide-react";
import { NEIGHBOURHOOD_NAME } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SignalCard } from "@/components/SignalCard";
import { AnatomyCivicRig } from "@/components/AnatomyCivicRig";

export default function HomePage() {
  const { signals } = useSignals();
  const recentSignals = signals.slice(0, 3);
  const parkabilityCount = signals.filter(
    (s) => s.type === "observation"
  ).length;
  const civicCount = signals.filter((s) => s.type !== "observation").length;

  return (
    <div className="w-full">
      {/* 1. MONUMENTAL DIAGONAL-SPLIT HERO */}
      <section className="relative min-h-[88vh] w-full bg-[var(--cg-crimson)] text-[var(--cg-cream)] overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        {/* Right Chevron Coral Diagonal Panel */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 right-0 w-[42%] bg-chevron-coral"
          style={{
            clipPath: "polygon(18% 0, 100% 0, 100% 100%, 0% 100%)",
          }}
        />

        {/* Center Angled Cutout Window */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 left-[30%] w-[36%] bg-[var(--cg-teal)]/35 border-x border-[var(--cg-cream)]/20"
          style={{
            clipPath: "polygon(12% 0, 78% 0, 96% 100%, 28% 100%)",
          }}
        >
          <div className="w-full h-full bg-gradient-to-b from-black/20 via-transparent to-black/40" />
        </div>

        {/* Top Bar: Location Stamp */}
        <div className="relative z-10 flex items-start justify-between">
          <span className="text-xs font-medium tracking-wide text-[var(--cg-cream)]/80">
            {NEIGHBOURHOOD_NAME}
          </span>
          <span className="hidden sm:block text-xs font-mono tracking-widest uppercase [writing-mode:vertical-rl] text-[var(--cg-ink)] font-semibold">
            {signals.length} LIVE SIGNALS
          </span>
        </div>

        {/* Massive Condensed Display Headline */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 my-auto py-8"
        >
          <h1 className="font-display text-[clamp(3.6rem,11vw,9.5rem)] leading-[0.86] tracking-tight text-[var(--cg-coral)]">
            READY FOR
            <br />
            <span className="text-[var(--cg-cream)]">COMMON</span>{" "}
            <span className="text-[var(--cg-ink)] md:text-[var(--cg-ink)]">
              GROUND?
            </span>
          </h1>
        </motion.div>

        {/* Bottom Row: Editorial Serif + Circular Action + Arrow */}
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
          <p className="font-editorial text-2xl sm:text-3xl lg:text-4xl leading-[1.1] text-[var(--cg-coral)] max-w-md">
            CommonGround is where local observations meet collective civic
            action.
          </p>

          <div className="flex items-center gap-6">
            <Link
              href="/explore"
              className="group flex flex-col items-center gap-2 text-[var(--cg-cream)]"
            >
              <span className="w-14 h-14 rounded-full bg-[var(--cg-amber)] text-[var(--cg-ink)] flex items-center justify-center group-hover:scale-105 transition-transform">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
              <span className="font-display text-xs tracking-widest">
                EXPLORE
              </span>
            </Link>

            <Link
              href="/civicsignal?new=1"
              aria-label="Report a civic signal"
              className="text-[var(--cg-ink)] hover:translate-x-1.5 transition-transform"
            >
              <ArrowRight className="w-12 h-12 sm:w-16 sm:h-16 stroke-[2.5]" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. CRIMSON EDITORIAL STATEMENT BAND */}
      <section className="bg-[var(--cg-crimson-deep)] text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7">
            <h2 className="font-display text-[clamp(3.2rem,8.5vw,7.5rem)] leading-[0.88] text-[var(--cg-coral)]">
              MAJOR
              <br />
              SIGNALS
              <br />
              WELL-TOLD.
            </h2>
          </div>

          <div className="lg:col-span-5 space-y-6 lg:pt-4">
            <p className="font-editorial text-2xl sm:text-3xl leading-snug text-[var(--cg-coral)]">
              We surface the everyday details that matter—and turn them into
              structured, shareable civic action.
            </p>
            <p className="text-sm sm:text-base text-[var(--cg-cream)]/80 leading-relaxed">
              Check real path comfort, shade, seating, and accessibility before
              you visit Kamala Nehru Park, or turn a neighbourhood issue into a
              ready-to-share English and Marathi report in seconds.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/parkability?new=1"
                className="px-5 py-3 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] transition-colors"
              >
                + ADD OBSERVATION
              </Link>
              <Link
                href="/civicsignal?new=1"
                className="px-5 py-3 border border-[var(--cg-cream)]/40 text-[var(--cg-cream)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] hover:text-[var(--cg-ink)] transition-colors"
              >
                + REPORT ISSUE
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ANATOMY ISOMETRIC RIG SECTION */}
      <section className="bg-[var(--cg-cream)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-14 sm:py-20 border-b border-[var(--cg-border)]">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-editorial italic text-2xl sm:text-3xl text-[var(--cg-crimson)]">
              One shared instrument for the neighbourhood.
            </p>
            <p className="text-sm sm:text-base text-[var(--cg-muted)] leading-relaxed">
              Parkability tracks comfort and accessibility on the ground;
              CivicSignal structures issues for municipal follow-through. Click
              the rig to inspect both channels.
            </p>
          </div>
          <div className="lg:col-span-7">
            <AnatomyCivicRig
              signalCount={signals.length}
              parkabilityCount={parkabilityCount}
              civicCount={civicCount}
            />
          </div>
        </div>
      </section>

      {/* 4. HORIZONTAL COLOR-BLOCKED ACTION BANDS (Monument.tv Contact/Pitch/Casting style) */}
      <section aria-label="Core modules">
        <Link
          href="/explore"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-crimson)] text-[var(--cg-coral)] hover:bg-[var(--cg-crimson-deep)] transition-colors"
        >
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            EXPLORE FEED
          </span>
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
        </Link>

        <Link
          href="/parkability"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-teal)] text-[var(--cg-cream)] hover:brightness-95 transition-[filter]"
        >
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            PARKABILITY
          </span>
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
        </Link>

        <Link
          href="/civicsignal"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-amber)] text-[var(--cg-ink)] hover:brightness-95 transition-[filter]"
        >
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            CIVICSIGNAL
          </span>
        </Link>
      </section>

      {/* 5. RECENT NEIGHBOURHOOD SIGNALS */}
      <section className="bg-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cg-border)] pb-4">
            <div>
              <h2 className="font-display text-4xl sm:text-5xl text-[var(--cg-ink)]">
                RECENT SIGNALS
              </h2>
              <p className="text-sm text-[var(--cg-muted)] mt-1">
                Latest observations and reports from {NEIGHBOURHOOD_NAME}
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 font-display text-lg text-[var(--cg-crimson)] hover:text-[var(--cg-coral)] transition-colors"
            >
              VIEW ALL ({signals.length}) <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {recentSignals.map((signal) => (
              <SignalCard key={signal.id} signal={signal} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
