import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TopographicPattern } from "@/components/TopographicPattern";

export default function NotFound() {
  return (
    <div className="relative min-h-[84vh] overflow-hidden bg-[var(--cg-coral)] text-[var(--cg-ink)] flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-14 sm:py-18">
      <TopographicPattern variant="vermilion" />

      {/* Top Metadata & Vertical Rotated Stamp */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <p className="text-xs font-mono uppercase tracking-widest px-2.5 py-1 bg-[var(--cg-ink)] text-[var(--cg-cream)]">
          Error 404 · Unmapped Sector
        </p>
        <span
          aria-hidden="true"
          className="hidden sm:block text-[11px] font-mono uppercase tracking-[0.2em] [writing-mode:vertical-rl] font-semibold"
        >
          404 · NOT FOUND
        </span>
      </div>

      {/* Main Display Copy */}
      <div className="relative z-10 my-auto py-8 max-w-4xl space-y-5">
        <h1 className="font-display text-[clamp(3.2rem,9vw,8rem)] leading-[0.84] tracking-[-0.02em] text-[var(--cg-ink)] break-words min-w-0">
          SPACE NOT FOUND
        </h1>
        <p className="font-editorial italic text-2xl sm:text-3xl text-[var(--cg-crimson-deep)] max-w-xl leading-snug">
          The page or public ground you requested is off the current map.
        </p>
        <p className="text-sm sm:text-base text-[var(--cg-ink)]/80 max-w-lg leading-relaxed">
          It may have been archived, moved, or entered with an unrecognized
          route identifier. Return to the network atlas to continue exploring.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="relative z-10 flex flex-wrap gap-4">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 px-6 py-3.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-display text-xl tracking-wide hover:bg-[var(--cg-cream)] hover:text-[var(--cg-ink)] transition-colors"
        >
          <span>BACK TO DISCOVER</span>
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
        </Link>
        <Link
          href="/explore"
          className="group inline-flex items-center gap-2 px-6 py-3.5 border-2 border-[var(--cg-ink)] bg-transparent text-[var(--cg-ink)] font-display text-xl tracking-wide hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors"
        >
          <span>EXPLORE SPACES</span>
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
