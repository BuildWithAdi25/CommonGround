import React from "react";
import Link from "next/link";
import { TopographicPattern } from "@/components/TopographicPattern";

export function Footer() {
  return (
    <footer className="relative overflow-hidden md:pl-14 bg-[var(--cg-ink)] text-[var(--cg-cream)] border-t border-white/10">
      <TopographicPattern variant="obsidian" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-14 sm:py-18">
        <div className="grid md:grid-cols-12 gap-10 items-start">
          {/* Oversized Stacked Wordmark */}
          <div className="md:col-span-6 space-y-4">
            <Link
              href="/"
              className="inline-block font-display text-6xl sm:text-7xl lg:text-8xl leading-[0.82] text-[var(--cg-cream)] hover:text-[var(--cg-coral)] transition-colors"
            >
              COMMON
              <br />
              GROUND
            </Link>
            <p className="font-editorial italic text-lg sm:text-xl text-[var(--cg-cream)]/75 max-w-sm">
              Where public spaces meet live civic intelligence.
            </p>
          </div>

          {/* Right Directory & Contact Columns */}
          <div className="md:col-span-6 grid sm:grid-cols-2 gap-8 text-sm">
            <div className="space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--cg-cream)]/55">
                Contact &amp; Network
              </p>
              <p className="font-display text-xl sm:text-2xl tracking-wide text-[var(--cg-cream)]">
                HELLO@COMMONGROUND.ORG
              </p>
              <p className="text-xs text-[var(--cg-cream)]/70 leading-relaxed">
                Global Open-Space Network · Civic &amp; Operator SaaS
              </p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs font-mono uppercase tracking-wider">
                <Link
                  href="/privacy"
                  className="underline underline-offset-4 hover:text-[var(--cg-coral)] transition-colors"
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  className="underline underline-offset-4 hover:text-[var(--cg-coral)] transition-colors"
                >
                  Terms &amp; Conditions
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--cg-cream)]/55">
                Explore
              </p>
              <ul className="space-y-1 font-display text-xl tracking-wide">
                <li>
                  <Link
                    href="/explore"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    EXPLORE
                  </Link>
                </li>
                <li>
                  <Link
                    href="/visits"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    MY VISITS
                  </Link>
                </li>
                <li>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    PRICING
                  </Link>
                </li>
                <li>
                  <Link
                    href="/operator"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    OPERATOR
                  </Link>
                </li>
                <li>
                  <Link
                    href="/parkability"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    PARKABILITY
                  </Link>
                </li>
                <li>
                  <Link
                    href="/civicsignal"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    CIVICSIGNAL
                  </Link>
                </li>
                <li>
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 hover:text-[var(--cg-coral)] transition-colors"
                  >
                    PROFILE
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-5 border-t border-[var(--cg-border-light)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono uppercase tracking-wider text-[var(--cg-cream)]/55">
          <span>© {new Date().getFullYear()} CommonGround Civic OS</span>
          <span>Live Capacity · Accessibility · Operator Portal</span>
        </div>
      </div>
    </footer>
  );
}
