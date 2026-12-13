"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { NEIGHBOURHOOD_NAME } from "@/lib/types";
import { useSignals } from "@/components/SignalContext";
import { AnatomyCivicRig } from "@/components/AnatomyCivicRig";

const NAV_ITEMS = [
  { href: "/", label: "DISCOVER" },
  { href: "/explore", label: "EXPLORE" },
  { href: "/visits", label: "MY VISITS" },
  { href: "/community", label: "COMMUNITY" },
  { href: "/profile", label: "PROFILE" },
];

export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { signals } = useSignals();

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
        className="hidden md:flex fixed inset-y-0 left-0 w-14 z-50 bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] flex-col items-center justify-between py-4 border-r border-black/20"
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

        {/* Center Menu Toggle (= / ×) */}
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

        {/* Bottom Rotated Label */}
        <Link
          href="/explore"
          onClick={() => setMenuOpen(false)}
          className="mb-8 text-[10px] font-bold tracking-[0.16em] uppercase [writing-mode:vertical-rl] rotate-180 hover:text-[var(--cg-coral)] transition-colors"
        >
          Explore
        </Link>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-50 bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] px-4 h-14 flex items-center justify-between border-b border-black/20">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="font-display text-xl tracking-tight"
        >
          COMMONGROUND
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="px-2 py-1 font-display text-lg"
        >
          {menuOpen ? "CLOSE ×" : "MENU ="}
        </button>
      </header>

      {/* Full-Screen Split-Panel Navigation Overlay */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 md:left-14 z-40 grid md:grid-cols-2 bg-[var(--cg-crimson)]"
          >
            {/* Left Coral Panel with Massive Condensed Links */}
            <nav
              aria-label="Full screen navigation"
              className="bg-chevron-coral flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-y-auto"
            >
              <div className="space-y-1 sm:space-y-2 my-auto">
                {NAV_ITEMS.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`block font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.88] transition-colors ${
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
                <span>{NEIGHBOURHOOD_NAME}</span>
                <Link
                  href="/civicsignal?new=1"
                  onClick={() => setMenuOpen(false)}
                  className="underline underline-offset-4 hover:opacity-75"
                >
                  + Report Issue
                </Link>
              </div>
            </nav>

            {/* Right Crimson Editorial + Anatomy Rig Panel */}
            <div className="hidden md:flex flex-col justify-between p-10 lg:p-14 bg-[var(--cg-crimson)] text-[var(--cg-cream)]">
              <div className="space-y-3">
                <p className="font-editorial italic text-2xl lg:text-3xl text-[var(--cg-coral)]">
                  Where local observations meet collective civic action.
                </p>
                <p className="text-sm text-[var(--cg-cream)]/80 max-w-md leading-relaxed">
                  Every comfort check and issue report across Pune, Bengaluru,
                  and Mumbai feeds into one shared open-space record.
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
