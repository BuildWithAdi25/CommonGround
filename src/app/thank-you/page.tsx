import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Thank You",
  description: "Your CommonGround submission has been recorded.",
};

export default function ThankYouPage() {
  return (
    <div className="min-h-[80vh] bg-[var(--cg-cream)] flex items-center justify-center px-6 py-16">
      <div className="max-w-lg w-full bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] p-8 sm:p-10 text-center space-y-5">
        <CheckCircle2 className="w-12 h-12 text-[var(--cg-teal)] mx-auto" />
        <h1 className="font-display text-4xl sm:text-5xl text-[var(--cg-ink)]">
          THANK YOU
        </h1>
        <p className="text-sm text-[var(--cg-muted)] leading-relaxed">
          Your submission has been recorded. You can manage your planned visits
          or browse community updates anytime.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/visits"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--cg-crimson)] text-[var(--cg-cream)] font-display text-lg"
          >
            MY VISITS <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/explore"
            className="px-5 py-2.5 border border-[var(--cg-border)] font-display text-lg text-[var(--cg-ink)]"
          >
            EXPLORE SPACES
          </Link>
        </div>
      </div>
    </div>
  );
}
