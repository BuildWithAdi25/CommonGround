"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Calendar, Compass, MapPin, Search } from "lucide-react";
import { ACTIVITY_CATEGORIES, SPACE_CATEGORIES } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { SpaceCard } from "@/components/SpaceCard";
import { AnatomyCivicRig } from "@/components/AnatomyCivicRig";

export default function HomePage() {
  const router = useRouter();
  const { spaces, signals, selectedCity, setSelectedCity } = useSignals();
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll();
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const panelY = useTransform(heroProgress, [0, 1], ["0%", "14%"]);
  const headlineY = useTransform(heroProgress, [0, 1], ["0%", "18%"]);

  const [locationQuery, setLocationQuery] = useState("");
  const [activityQuery, setActivityQuery] = useState("");
  const [dateQuery, setDateQuery] = useState("");

  const cities = Array.from(new Set(spaces.map((s) => s.city)));
  const featuredSpaces = (
    selectedCity ? spaces.filter((s) => s.city === selectedCity) : spaces
  ).slice(0, 3);

  const parkabilityCount = signals.filter(
    (s) => s.type === "observation"
  ).length;
  const civicCount = signals.filter((s) => s.type !== "observation").length;

  const handleFindSpaces = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (locationQuery.trim()) params.set("q", locationQuery.trim());
    if (activityQuery) params.set("activity", activityQuery);
    if (dateQuery) params.set("date", dateQuery);
    router.push(`/explore?${params.toString()}`);
  };

  return (
    <div className="w-full">
      {/* Scroll Progress Indicator */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 md:left-14 right-0 h-[3px] bg-[var(--cg-coral)] origin-left z-50 pointer-events-none"
        style={{ scaleX: scrollYProgress }}
      />

      {/* 1. MONUMENTAL DIAGONAL-SPLIT HERO */}
      <section
        ref={heroRef}
        className="relative min-h-[86vh] w-full bg-[var(--cg-crimson)] text-[var(--cg-cream)] overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14"
      >
        <motion.div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 right-0 w-[40%] bg-chevron-coral"
          style={{
            clipPath: "polygon(18% 0, 100% 0, 100% 100%, 0% 100%)",
            y: panelY,
          }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono uppercase tracking-widest opacity-80">
              Location:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCity(null)}
              className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                selectedCity === null
                  ? "bg-[var(--cg-cream)] text-[var(--cg-ink)]"
                  : "bg-black/25 text-[var(--cg-cream)] hover:bg-black/40"
              }`}
            >
              All Cities
            </button>
            {cities.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setSelectedCity(city)}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  selectedCity === city
                    ? "bg-[var(--cg-cream)] text-[var(--cg-ink)]"
                    : "bg-black/25 text-[var(--cg-cream)] hover:bg-black/40"
                }`}
              >
                {city}
              </button>
            ))}
          </div>

          <span className="hidden sm:block text-xs font-mono tracking-widest uppercase [writing-mode:vertical-rl] text-[var(--cg-ink)] font-semibold">
            {spaces.length} OPEN SPACES
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{ y: headlineY }}
          className="relative z-10 my-auto py-6 max-w-5xl"
        >
          <h1 className="font-display text-[clamp(3.2rem,9.5vw,8rem)] leading-[0.86] tracking-tight text-[var(--cg-coral)]">
            FIND YOUR SPACE.
            <br />
            <span className="text-[var(--cg-cream)]">PLAN YOUR TIME.</span>
            <br />
            <span className="text-[var(--cg-ink)] md:text-[var(--cg-cream)]">
              MAKE IT YOURS.
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--cg-cream)]/90 max-w-2xl leading-relaxed">
            Discover parks, open grounds, waterfronts, recreational spaces and
            community destinations. Choose what you want to do, when you want to
            visit, and find a space that fits.
          </p>
        </motion.div>

        <div className="relative z-10 flex flex-wrap items-center gap-4">
          <Link
            href="/explore"
            data-cursor="EXPLORE"
            className="inline-flex items-center gap-2 px-6 py-3.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-xl tracking-wide hover:bg-[var(--cg-cream)] active:scale-[0.98] transition-all"
          >
            EXPLORE SPACES <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/explore?mode=plan"
            data-cursor="PLAN"
            className="inline-flex items-center gap-2 px-6 py-3.5 border border-[var(--cg-cream)]/50 text-[var(--cg-cream)] font-display text-xl tracking-wide hover:bg-[var(--cg-cream)] hover:text-[var(--cg-ink)] active:scale-[0.98] transition-all"
          >
            PLAN YOUR VISIT <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* 2. LOCATION, ACTIVITY & DATE DISCOVERY BAR */}
      <section className="bg-[var(--cg-ink)] text-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-8 border-b border-white/10">
        <form
          onSubmit={handleFindSpaces}
          className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="home-location"
              className="block text-xs font-mono uppercase tracking-wider text-[var(--cg-cream)]/70"
            >
              Location (City or Locality)
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-coral)]" />
              <input
                id="home-location"
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="e.g. Pune, Bengaluru, Bandra..."
                className="w-full pl-9 pr-3 py-2.5 bg-white/10 border border-white/20 text-sm text-[var(--cg-cream)] placeholder:text-white/40"
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="home-activity"
              className="block text-xs font-mono uppercase tracking-wider text-[var(--cg-cream)]/70"
            >
              Activity
            </label>
            <div className="relative">
              <Compass className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-coral)]" />
              <select
                id="home-activity"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white/10 border border-white/20 text-sm text-[var(--cg-cream)]"
              >
                <option value="" className="text-black">
                  Any Activity
                </option>
                {ACTIVITY_CATEGORIES.map((act) => (
                  <option key={act} value={act} className="text-black">
                    {act}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="home-date"
              className="block text-xs font-mono uppercase tracking-wider text-[var(--cg-cream)]/70"
            >
              Visit Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cg-coral)]" />
              <input
                id="home-date"
                type="date"
                value={dateQuery}
                onChange={(e) => setDateQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white/10 border border-white/20 text-sm text-[var(--cg-cream)]"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[var(--cg-coral)] text-[var(--cg-ink)] font-display text-lg tracking-wide hover:bg-[var(--cg-cream)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              FIND SPACES
            </button>
          </div>
        </form>
      </section>

      {/* 3. FEATURED DESTINATIONS */}
      <section className="bg-[var(--cg-cream)] px-6 sm:px-10 lg:px-14 py-14 sm:py-20 border-b border-[var(--cg-border)]">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cg-border)] pb-4">
            <div>
              <h2 className="font-display text-4xl sm:text-5xl text-[var(--cg-ink)]">
                FEATURED DESTINATIONS
              </h2>
              <p className="text-sm text-[var(--cg-muted)] mt-1">
                {selectedCity
                  ? `Showing open spaces in ${selectedCity} (Demo Catalogue)`
                  : "Showing open spaces across all available cities (Demo Catalogue)"}
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 font-display text-lg text-[var(--cg-crimson)] hover:text-[var(--cg-coral)] transition-colors"
            >
              VIEW ALL ({spaces.length}) <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {featuredSpaces.map((space) => (
              <SpaceCard key={space.id} space={space} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. SPACE CATEGORIES */}
      <section className="bg-[var(--cg-surface)] px-6 sm:px-10 lg:px-14 py-14 border-b border-[var(--cg-border)]">
        <div className="max-w-7xl mx-auto space-y-6">
          <h2 className="font-display text-3xl sm:text-4xl text-[var(--cg-ink)]">
            BROWSE BY CATEGORY
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {SPACE_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/explore?category=${encodeURIComponent(cat)}`}
                className="p-4 bg-[var(--cg-cream)] border border-[var(--cg-border)] hover:border-[var(--cg-crimson)] hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors flex flex-col justify-between min-h-[100px]"
              >
                <span className="font-display text-lg leading-tight">
                  {cat}
                </span>
                <ArrowRight className="w-4 h-4 self-end mt-3" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. ANATOMY ISOMETRIC RIG SECTION */}
      <section className="bg-[var(--cg-cream)] text-[var(--cg-ink)] px-6 sm:px-10 lg:px-14 py-14 sm:py-20 border-b border-[var(--cg-border)]">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-editorial italic text-2xl sm:text-3xl text-[var(--cg-crimson)]">
              Community intelligence, attached to every space.
            </p>
            <p className="text-sm sm:text-base text-[var(--cg-muted)] leading-relaxed">
              Parkability tracks comfort and accessibility on the ground;
              CivicSignal structures issues for community follow-through.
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

      {/* 6. HORIZONTAL COLOR-BLOCKED ACTION BANDS */}
      <section aria-label="Core modules">
        <Link
          href="/explore"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-crimson)] text-[var(--cg-coral)] hover:bg-[var(--cg-crimson-deep)] transition-colors"
        >
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            EXPLORE SPACES
          </span>
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
        </Link>

        <Link
          href="/visits"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-teal)] text-[var(--cg-cream)] hover:brightness-95 transition-[filter]"
        >
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            MY VISITS
          </span>
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
        </Link>

        <Link
          href="/community"
          className="group flex items-center justify-between px-6 sm:px-10 lg:px-14 py-8 sm:py-12 bg-[var(--cg-amber)] text-[var(--cg-ink)] hover:brightness-95 transition-[filter]"
        >
          <span className="font-display text-5xl sm:text-7xl lg:text-8xl leading-none">
            COMMUNITY
          </span>
          <ArrowRight className="w-10 h-10 sm:w-14 sm:h-14 group-hover:translate-x-2 transition-transform" />
        </Link>
      </section>
    </div>
  );
}
