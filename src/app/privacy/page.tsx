import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How CommonGround handles your location preferences, demo bookings, and community observations.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--cg-cream)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-14">
      <div className="max-w-3xl mx-auto space-y-6 bg-[var(--cg-surface)] border border-[var(--cg-border)] p-8 sm:p-10">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-crimson)]">
          Legal · Last updated Dec 2026
        </p>
        <h1 className="font-display text-4xl sm:text-6xl leading-[0.9]">
          PRIVACY POLICY
        </h1>
        <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
          CommonGround respects your privacy. Location permissions are strictly
          optional—you can browse all open spaces manually without sharing your
          device location.
        </p>
        <div className="space-y-4 text-sm text-[var(--cg-ink)] leading-relaxed">
          <h2 className="font-display text-xl">1. DATA WE STORE</h2>
          <p className="text-[var(--cg-muted)]">
            Your city preferences, saved spaces, demo bookings, and community
            submissions are stored locally in your browser and on our demo
            server store. Passwords for registered accounts are hashed using{" "}
            <code>scrypt</code> with per-user random salts.
          </p>
          <h2 className="font-display text-xl">2. COOKIES</h2>
          <p className="text-[var(--cg-muted)]">
            We use an HTTP-only session cookie for authentication and a local
            preference key to remember your cookie consent choice.
          </p>
          <h2 className="font-display text-xl">3. CONTACT</h2>
          <p className="text-[var(--cg-muted)]">
            Questions? Reach us at{" "}
            <a
              href="mailto:hello@commonground.org"
              className="underline text-[var(--cg-crimson)]"
            >
              hello@commonground.org
            </a>
            .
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
