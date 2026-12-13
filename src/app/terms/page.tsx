import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms of use for CommonGround open-space discovery, Parkability, CivicSignal, and demo bookings.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--cg-cream)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-14">
      <div className="max-w-3xl mx-auto space-y-6 bg-[var(--cg-surface)] border border-[var(--cg-border)] p-8 sm:p-10">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-crimson)]">
          Legal · Last updated Dec 2026
        </p>
        <h1 className="font-display text-4xl sm:text-6xl leading-[0.9]">
          TERMS & CONDITIONS
        </h1>
        <div className="space-y-4 text-sm text-[var(--cg-ink)] leading-relaxed">
          <h2 className="font-display text-xl">1. DEMO AVAILABILITY & BOOKINGS</h2>
          <p className="text-[var(--cg-muted)]">
            Space listings, opening hours, and reservation slots marked as{" "}
            <strong>Demo Listing</strong> or <strong>Demo Booking</strong> are
            for demonstration purposes and do not constitute legally binding
            venue reservations.
          </p>
          <h2 className="font-display text-xl">2. COMMUNITY OBSERVATIONS</h2>
          <p className="text-[var(--cg-muted)]">
            Parkability observations are community-contributed and are not
            official accessibility or safety certifications. CivicSignal reports
            are not official municipal complaints.
          </p>
          <h2 className="font-display text-xl">3. ACCEPTABLE USE</h2>
          <p className="text-[var(--cg-muted)]">
            Do not submit abusive, spam, or misleading reports. Automated
            requests are rate-limited.
          </p>
        </div>
        <div className="pt-4 border-t border-[var(--cg-border)]">
          <Link
            href="/"
            className="font-display text-lg text-[var(--cg-crimson)] hover:underline"
          >
            ← BACK TO DISCOVER
          </Link>
        </div>
      </div>
    </div>
  );
}
