"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { NEIGHBOURHOOD_NAME } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { AnatomyCivicRig } from "@/components/AnatomyCivicRig";

const BASE_NAV_ITEMS = [
  { href: "/", label: "DISCOVER" },
  { href: "/explore", label: "EXPLORE" },
  { href: "/visits", label: "MY VISITS" },
  { href: "/community", label: "COMMUNITY" },
  { href: "/pricing", label: "PRICING" },
  { href: "/operator", label: "OPERATOR" },
  { href: "/profile", label: "PROFILE" },
];

export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { signals, spaces, user, liveConnected } = useSignals();

  const navItems = useMemo(() => {
    if (user?.role === "admin") {
      return [...BASE_NAV_ITEMS, { href: "/admin", label: "ADMIN" }];
    }
    return BASE_NAV_ITEMS;
  }, [user]);

  const parkabilityCount = signals.filter(
    (s) => s.type === "observation"
  ).length;
  const civicCount = signals.filter((s) => s.type !== "observation").length;

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <>
      {/* Desktop Left Vertical Rail (Monument.tv style) */}
      <aside
        aria-label="Primary rail navigation"
        className="hidden md:flex fixed inset-y-0 left-0 w-14 z-[60] bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] flex-col items-center justify-between py-4 border-r border-black/20"
      >
        {/* Top CG Monogram */}
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="font-display text-2xl leading-none tracking-tight text-center hover:scale-105 transition-transform px-1"
          aria-label="CommonGround Home"
        >
          <span className="text-[var(--cg-coral)]">C</span>
          <span className="text-[var(--cg-amber)]">G</span>
        </Link>

        {/* Center Menu Toggle (= / ×) + Live Pulse */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="w-10 h-10 flex flex-col items-center justify-center gap-1.5 hover:text-[var(--cg-coral)] transition-colors cursor-pointer"
          >
            {menuOpen ? (
              <span className="font-display text-2xl leading-none">×</span>
            ) : (
              <>
                <span className="w-5 h-[2.5px] bg-current block" />
                <span className="w-5 h-[2.5px] bg-current block" />
              </>
            )}
          </button>

          <span
            title={liveConnected ? "Live SSE stream connected" : "Connecting live stream"}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                liveConnected
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-[var(--cg-amber)]"
              }`}
            />
            <span className="text-[8px] font-mono uppercase tracking-widest opacity-80">
              {liveConnected ? "LIVE" : "SYNC"}
            </span>
          </span>
        </div>

        {/* Bottom Rotated Label + Quick Pricing */}
        <div className="flex flex-col items-center gap-4 mb-4">
          {user && (
            <Link
              href="/profile"
              onClick={() => setMenuOpen(false)}
              title={`${user.name} (${user.role})`}
              className="w-7 h-7 bg-[var(--cg-ink)] border border-white/25 text-[var(--cg-amber)] font-display text-xs flex items-center justify-center hover:border-[var(--cg-coral)] transition-colors"
            >
              {user.name.slice(0, 2).toUpperCase()}
            </Link>
          )}
          <Link
            href="/explore"
            onClick={() => setMenuOpen(false)}
            className="text-[10px] font-bold tracking-[0.16em] uppercase [writing-mode:vertical-rl] rotate-180 hover:text-[var(--cg-coral)] transition-colors"
          >
            Explore
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-[60] bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] px-4 h-14 flex items-center justify-between border-b border-black/20">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="font-display text-xl tracking-tight"
          >
            COMMONGROUND
          </Link>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono uppercase border border-white/20 ${
              liveConnected ? "text-emerald-300" : "text-[var(--cg-amber)]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveConnected ? "bg-emerald-400 animate-pulse" : "bg-[var(--cg-amber)]"
              }`}
            />
            {liveConnected ? "LIVE" : "SYNC"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <Link
              href="/profile"
              onClick={() => setMenuOpen(false)}
              className="px-2 py-0.5 text-[10px] font-mono uppercase bg-black/30 border border-white/20 text-[var(--cg-amber)]"
            >
              {user.role}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="px-2 py-1 font-display text-lg cursor-pointer"
          >
            {menuOpen ? "CLOSE ×" : "MENU ="}
          </button>
        </div>
      </header>

      {/* Full-Screen Split-Panel Navigation Overlay */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 top-14 md:top-0 md:left-14 z-50 grid md:grid-cols-2 bg-[var(--cg-crimson)]"
          >
            {/* Left Coral Panel with Massive Condensed Links */}
            <nav
              aria-label="Full screen navigation"
              className="bg-chevron-coral flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-y-auto"
            >
              <div className="space-y-1 sm:space-y-1.5 my-auto">
                {navItems.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`block font-display text-4xl sm:text-5xl lg:text-6xl leading-[0.9] transition-colors ${
                        isActive
                          ? "text-[var(--cg-ink)]"
                          : "text-[var(--cg-cream)] hover:text-[var(--cg-ink)]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="pt-6 border-t border-black/15 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--cg-ink)]">
                <span>
                  {NEIGHBOURHOOD_NAME} · {spaces.length} Spaces
                </span>
                <div className="flex items-center gap-4">
                  <Link
                    href="/pricing"
                    onClick={() => setMenuOpen(false)}
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    Passes &amp; Plans
                  </Link>
                  <Link
                    href="/civicsignal?new=1"
                    onClick={() => setMenuOpen(false)}
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    + Report Issue
                  </Link>
                </div>
              </div>
            </nav>

            {/* Right Crimson Editorial + Anatomy Rig Panel */}
            <div className="hidden md:flex flex-col justify-between p-10 lg:p-14 bg-[var(--cg-crimson)] text-[var(--cg-cream)] overflow-y-auto">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                  <span className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        liveConnected
                          ? "bg-emerald-400 animate-pulse"
                          : "bg-[var(--cg-amber)]"
                      }`}
                    />
                    {liveConnected
                      ? "Real-Time Telemetry Active"
                      : "Connecting Telemetry"}
                  </span>
                  {user ? (
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="px-2.5 py-1 bg-black/30 border border-white/20 text-xs font-mono"
                    >
                      {user.name} · {user.role.toUpperCase()}
                    </Link>
                  ) : (
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="px-2.5 py-1 bg-[var(--cg-coral)] text-[var(--cg-ink)] text-xs font-mono font-semibold"
                    >
                      Sign In / Register
                    </Link>
                  )}
                </div>

                <p className="font-editorial italic text-2xl lg:text-3xl text-[var(--cg-coral)]">
                  Where local observations meet collective civic action.
                </p>
                <p className="text-sm text-[var(--cg-cream)]/80 max-w-md leading-relaxed">
                  Track live space occupancy, book slots or day passes, manage
                  hosted venues, and contribute Parkability &amp; CivicSignal
                  intelligence across global cities.
                </p>
              </div>

              <AnatomyCivicRig
                signalCount={signals.length}
                parkabilityCount={parkabilityCount}
                civicCount={civicCount}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
