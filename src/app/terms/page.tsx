import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TopographicPattern } from "@/components/TopographicPattern";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms of use for CommonGround open-space discovery, Parkability, CivicSignal, and demo bookings.",
};

export default function TermsPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--cg-cream)] text-[var(--cg-ink)] px-5 sm:px-10 lg:px-16 py-12 sm:py-18">
      {/* Top-Right Diagonal Vermilion & Crimson Topographic Wedge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 w-36 sm:w-64 lg:w-80 h-64 sm:h-96 overflow-hidden"
      >
        <div
          className="absolute inset-0 bg-[var(--cg-coral)]"
          style={{ clipPath: "polygon(32% 0, 100% 0, 100% 100%, 72% 100%)" }}
        >
          <TopographicPattern variant="vermilion" />
        </div>
        <div
          className="absolute inset-0 bg-[var(--cg-crimson)]"
          style={{ clipPath: "polygon(78% 0, 100% 0, 100% 72%)" }}
        >
          <TopographicPattern variant="crimson" />
        </div>
      </div>

      {/* Persistent Vertical Rotated Legal Stamp */}
      <span
        aria-hidden="true"
        className="hidden sm:block absolute top-8 right-5 lg:right-8 z-10 text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--cg-cream)] font-semibold [writing-mode:vertical-rl]"
      >
        LEGAL · DEC 2026
      </span>

      <div className="relative z-10 max-w-3xl space-y-10">
        <header className="space-y-4">
          <h1 className="font-display text-[clamp(2.8rem,7.5vw,6rem)] leading-[0.86] tracking-[-0.02em] text-[var(--cg-ink)] break-words min-w-0">
            TERMS &amp; CONDITIONS
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-crimson)]">
            Last Updated: December 18, 2026
          </p>
          <p className="font-editorial text-xl sm:text-2xl text-[var(--cg-ink)]/90 leading-snug max-w-2xl">
            By accessing CommonGround, reserving timed slots, or contributing
            community observations, you agree to these operational terms.
          </p>
        </header>

        <div className="space-y-8 text-sm sm:text-base text-[var(--cg-ink)] leading-relaxed border-t border-[var(--cg-ink)]/20 pt-8">
          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              1. DEMO AVAILABILITY &amp; BOOKINGS
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              Space listings, opening hours, and reservation slots marked as{" "}
              <strong>Demo Listing</strong> or <strong>Demo Booking</strong> are
              for demonstration purposes and do not constitute legally binding
              venue reservations. Commercial demo checkouts simulate pricing
              tiers, discounts, and fee splits without charging live payment
              instruments.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              2. COMMUNITY OBSERVATIONS
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              Parkability observations are community-contributed comfort and
              accessibility notes and are not official accessibility or safety
              certifications. CivicSignal reports are structured community
              dispatches and are not official municipal complaints.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              3. ACCEPTABLE USE
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              Do not submit abusive, spam, or misleading reports. Automated
              requests and brute-force authentication attempts are rate-limited.
              Contact{" "}
              <a
                href="mailto:hello@commonground.org"
                className="underline underline-offset-4 text-[var(--cg-crimson)] hover:text-[var(--cg-coral)] font-medium"
              >
                hello@commonground.org
              </a>{" "}
              for operator verification inquiries.
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-[var(--cg-ink)]/20 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 font-display text-xl text-[var(--cg-crimson)] hover:text-[var(--cg-ink)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span>BACK TO DISCOVER</span>
          </Link>
          <Link
            href="/privacy"
            className="text-xs font-mono uppercase tracking-wider underline underline-offset-4 text-[var(--cg-ink)] hover:text-[var(--cg-crimson)]"
          >
            Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
