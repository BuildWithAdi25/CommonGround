import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[82vh] bg-[var(--cg-crimson)] text-[var(--cg-cream)] flex flex-col justify-center px-6 sm:px-10 lg:px-14 py-16">
      <div className="max-w-3xl space-y-6">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--cg-coral)]">
          Error 404
        </p>
        <h1 className="font-display text-6xl sm:text-8xl leading-[0.86]">
          SPACE NOT FOUND
        </h1>
        <p className="text-base text-[var(--cg-cream)]/85 max-w-xl">
          The page or open space you are looking for does not exist or may have
          moved.
        </p>
        <div className="flex flex-wrap gap-4 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-xl"
          >
            BACK TO DISCOVER <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-6 py-3 border border-[var(--cg-cream)]/50 text-[var(--cg-cream)] font-display text-xl"
          >
            EXPLORE SPACES
          </Link>
        </div>
      </div>
    </div>
  );
}
