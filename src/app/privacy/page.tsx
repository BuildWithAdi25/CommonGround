import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TopographicPattern } from "@/components/TopographicPattern";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How CommonGround handles your location preferences, demo bookings, and community observations.",
};

export default function PrivacyPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--cg-cream)] text-[var(--cg-ink)] px-5 sm:px-10 lg:px-16 py-12 sm:py-18">
      {/* Top-Right Diagonal Vermilion & Crimson Topographic Wedge (00:50–00:52) */}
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
            PRIVACY POLICY
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-crimson)]">
            Last Updated: December 18, 2026
          </p>
          <p className="font-editorial text-xl sm:text-2xl text-[var(--cg-ink)]/90 leading-snug max-w-2xl">
            CommonGround (&ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;)
            respects your privacy. This Privacy Policy explains how we handle
            location preferences, reservations, and civic signals across the
            platform.
          </p>
        </header>

        <div className="space-y-8 text-sm sm:text-base text-[var(--cg-ink)] leading-relaxed border-t border-[var(--cg-ink)]/20 pt-8">
          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              1. DATA WE STORE
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              Location permissions are strictly optional—you can browse all open
              spaces manually across every city without sharing device
              coordinates. Your city preferences, saved spaces, demo bookings,
              and community submissions are stored in your browser and on our
              application server store. Passwords for registered accounts are
              hashed using <code>scrypt</code> with per-user random salts.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              2. COOKIES &amp; TELEMETRY
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              We use an HTTP-only session cookie for authentication and a local
              preference key to remember your cookie consent choice. Live
              check-in and occupancy updates broadcast anonymized capacity
              counts without exposing personal contact details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight">
              3. DATA ACCESS &amp; CONTACT
            </h2>
            <p className="text-[var(--cg-ink)]/80">
              You may request access to, correction of, or deletion of your
              account records at any time. Questions or privacy inquiries can be
              sent directly to{" "}
              <a
                href="mailto:hello@commonground.org"
                className="underline underline-offset-4 text-[var(--cg-crimson)] hover:text-[var(--cg-coral)] font-medium"
              >
                hello@commonground.org
              </a>
              .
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
            href="/terms"
            className="text-xs font-mono uppercase tracking-wider underline underline-offset-4 text-[var(--cg-ink)] hover:text-[var(--cg-crimson)]"
          >
            Terms &amp; Conditions →
          </Link>
        </div>
      </div>
    </div>
  );
}
