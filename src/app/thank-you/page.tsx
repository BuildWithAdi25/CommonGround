import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { TopographicPattern } from "@/components/TopographicPattern";

export const metadata: Metadata = {
  title: "Thank You",
  description: "Your CommonGround submission has been recorded.",
};

export default function ThankYouPage() {
  return (
    <div className="relative min-h-[82vh] overflow-hidden bg-[var(--cg-cream)] flex items-center justify-center px-5 sm:px-10 py-16">
      <TopographicPattern variant="cream" />

      <div className="relative z-10 max-w-xl w-full bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] overflow-hidden">
        <div className="h-2.5 w-full bg-[var(--cg-coral)] border-b border-[var(--cg-ink)]" />

        <div className="p-8 sm:p-12 text-center space-y-6">
          <div className="w-14 h-14 mx-auto bg-[var(--cg-teal)]/15 border border-[var(--cg-teal)] flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7 text-[var(--cg-teal)]" />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--cg-crimson)]">
              Confirmation · Recorded
            </p>
            <h1 className="font-display text-[clamp(2.8rem,6vw,4.5rem)] leading-[0.88] text-[var(--cg-ink)]">
              THANK YOU
            </h1>
            <p className="font-editorial italic text-xl text-[var(--cg-muted)] pt-1">
              Your CommonGround submission is live.
            </p>
          </div>

          <p className="text-sm text-[var(--cg-muted)] leading-relaxed max-w-md mx-auto">
            Your submission has been recorded in the civic ledger. Manage your
            planned visits or inspect community updates anytime.
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/visits"
              className="group inline-flex items-center gap-2 px-6 py-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-xl tracking-wide hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <span>MY VISITS</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
            <Link
              href="/explore"
              className="group inline-flex items-center gap-2 px-6 py-3 border-2 border-[var(--cg-ink)] font-display text-xl tracking-wide text-[var(--cg-ink)] hover:bg-[var(--cg-ink)] hover:text-[var(--cg-cream)] transition-colors"
            >
              <span>EXPLORE SPACES</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
