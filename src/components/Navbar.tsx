"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { NEIGHBOURHOOD_NAME } from "@/lib/types";
import { getRoutePreviewImage } from "@/lib/spaceVisuals";
import { useSignals } from "@/components/SignalContext";
import { AnatomyCivicRig } from "@/components/AnatomyCivicRig";
import { TopographicPattern } from "@/components/TopographicPattern";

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
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const { signals, spaces, user, liveConnected } = useSignals();

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const firstNavLinkRef = useRef<HTMLAnchorElement | null>(null);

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

  const activeHref = useMemo(() => {
    const exact = navItems.find((item) => item.href === pathname);
    if (exact) return exact.href;
    if (pathname.startsWith("/spaces/")) return "/explore";
    if (pathname.startsWith("/parkability") || pathname.startsWith("/civicsignal")) {
      return "/community";
    }
    return "/";
  }, [navItems, pathname]);

  const previewMeta = getRoutePreviewImage(hoveredHref ?? activeHref);

  // Move focus into drawer on open, and handle Escape -> close + restore focus
  useEffect(() => {
    if (!menuOpen) return;

    const focusTimer = requestAnimationFrame(() => {
      firstNavLinkRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setHoveredHref(null);
        requestAnimationFrame(() => {
          lastTriggerRef.current?.focus();
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    setHoveredHref(null);
  };

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    lastTriggerRef.current = e.currentTarget;
    if (menuOpen) {
      setMenuOpen(false);
      setHoveredHref(null);
      requestAnimationFrame(() => {
        lastTriggerRef.current?.focus();
      });
    } else {
      setMenuOpen(true);
      setHoveredHref(null);
    }
  };

  return (
    <>
      {/* Global 3px Vermilion Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 md:left-14 right-0 h-[3px] z-[70] bg-[var(--cg-coral)] origin-left pointer-events-none"
        style={{ scaleX: scrollYProgress }}
      />

      {/* Desktop Left Vertical Rail (#960D0D) */}
      <aside
        aria-label="Primary rail navigation"
        className="hidden md:flex fixed inset-y-0 left-0 w-14 z-[60] bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] flex-col items-center justify-between py-4 border-r border-black/25"
      >
        {/* Top Stacked CG Monogram */}
        <Link
          href="/"
          onClick={closeMenu}
          className="flex flex-col items-center leading-[0.78] font-display text-lg tracking-tight text-center hover:scale-105 transition-transform px-1"
          aria-label="CommonGround Home"
        >
          <span className="text-[var(--cg-cream)]">CMN</span>
          <span className="text-[var(--cg-coral)]">GND</span>
        </Link>

        {/* Center Menu Toggle (= / ×) + Live SSE Indicator */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={menuOpen}
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="w-10 h-10 flex flex-col items-center justify-center gap-1.5 hover:text-[var(--cg-coral)] transition-colors cursor-pointer relative"
          >
            <span
              className={`w-5 h-[2.5px] bg-current block transition-transform duration-200 ${
                menuOpen ? "translate-y-[4px] rotate-45" : ""
              }`}
            />
            <span
              className={`w-5 h-[2.5px] bg-current block transition-transform duration-200 ${
                menuOpen ? "-translate-y-[4px] -rotate-45" : ""
              }`}
            />
          </button>

          <span
            title={
              liveConnected ? "Live SSE stream connected" : "Connecting live stream"
            }
            className="flex flex-col items-center gap-1"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                liveConnected
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-[var(--cg-amber)]"
              }`}
            />
            <span className="text-[8px] font-mono uppercase tracking-widest opacity-85">
              {liveConnected ? "LIVE" : "SYNC"}
            </span>
          </span>
        </div>

        {/* Bottom User Badge + Rotated Vertical EXPLORE */}
        <div className="flex flex-col items-center gap-4 mb-3">
          {user && (
            <Link
              href="/profile"
              onClick={closeMenu}
              title={`${user.name} (${user.role})`}
              className="w-7 h-7 bg-[var(--cg-ink)] border border-white/25 text-[var(--cg-amber)] font-display text-xs flex items-center justify-center hover:border-[var(--cg-coral)] transition-colors"
            >
              {user.name.slice(0, 2).toUpperCase()}
            </Link>
          )}
          <Link
            href="/explore"
            onClick={closeMenu}
            className="text-[10px] font-mono font-semibold tracking-[0.18em] uppercase [writing-mode:vertical-rl] rotate-180 hover:text-[var(--cg-coral)] transition-colors"
          >
            EXPLORE
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar (< md) */}
      <header className="md:hidden sticky top-0 z-[60] bg-[var(--cg-crimson-rail)] text-[var(--cg-cream)] px-4 h-14 flex items-center justify-between border-b border-black/25">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            onClick={closeMenu}
            className="font-display text-xl tracking-tight shrink-0"
          >
            COMMONGROUND
          </Link>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono uppercase border border-white/20 shrink-0 ${
              liveConnected ? "text-emerald-300" : "text-[var(--cg-amber)]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveConnected
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-[var(--cg-amber)]"
              }`}
            />
            {liveConnected ? "LIVE" : "SYNC"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user && (
            <Link
              href="/profile"
              onClick={closeMenu}
              className="px-2 py-0.5 text-[10px] font-mono uppercase bg-black/30 border border-white/20 text-[var(--cg-amber)]"
            >
              {user.role}
            </Link>
          )}
          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="px-2 py-1 font-display text-lg cursor-pointer"
          >
            {menuOpen ? "CLOSE ×" : "MENU ="}
          </button>
        </div>
      </header>

      {/* Full-Screen Diagonal 2-Column Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={
              prefersReduced
                ? { opacity: 1 }
                : {
                    clipPath: "polygon(0% 0%, 10% 0%, 0% 100%, 0% 100%)",
                    opacity: 0.94,
                  }
            }
            animate={
              prefersReduced
                ? { opacity: 1 }
                : {
                    clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
                    opacity: 1,
                  }
            }
            exit={
              prefersReduced
                ? { opacity: 0 }
                : {
                    clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)",
                    opacity: 0.92,
                  }
            }
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 top-14 md:top-0 md:left-14 z-50 flex flex-col md:flex-row bg-[var(--cg-ink)] overflow-hidden"
          >
            {/* Left Vermilion Topographic Column */}
            <nav
              aria-label="Full screen navigation"
              onMouseLeave={() => setHoveredHref(null)}
              className="relative w-full md:w-1/2 h-full bg-[var(--cg-coral)] flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-y-auto"
            >
              <TopographicPattern variant="vermilion" />

              <div className="relative z-10 space-y-1 sm:space-y-1.5 my-auto py-4">
                {navItems.map((item, idx) => {
                  const isActive = activeHref === item.href;
                  const isHovered = hoveredHref === item.href;
                  const isDimmed = hoveredHref !== null && !isHovered;

                  return (
                    <Link
                      key={item.href}
                      ref={idx === 0 ? firstNavLinkRef : undefined}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={closeMenu}
                      onMouseEnter={() => setHoveredHref(item.href)}
                      onFocus={() => setHoveredHref(item.href)}
                      onBlur={() => setHoveredHref(null)}
                      className={`group flex items-center gap-3 font-display text-4xl sm:text-5xl lg:text-6xl leading-[0.88] transition-all duration-200 ${
                        isDimmed ? "opacity-45" : "opacity-100"
                      } ${
                        isHovered
                          ? "text-[var(--cg-cream)] translate-x-2"
                          : isActive
                            ? "text-[var(--cg-ink)]"
                            : "text-[var(--cg-cream)]/95 hover:text-[var(--cg-cream)]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        aria-hidden="true"
                        className={`text-3xl lg:text-4xl transition-all duration-200 ${
                          isHovered
                            ? "opacity-100 translate-x-0"
                            : "opacity-0 -translate-x-2"
                        }`}
                      >
                        →
                      </span>
                    </Link>
                  );
                })}
              </div>

              <div className="relative z-10 pt-5 border-t border-black/20 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--cg-ink)]">
                <span className="font-mono uppercase tracking-wider">
                  {NEIGHBOURHOOD_NAME} · {spaces.length} Spaces
                </span>
                <div className="flex items-center gap-4">
                  <Link
                    href="/pricing"
                    onClick={closeMenu}
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    Passes &amp; Plans
                  </Link>
                  <Link
                    href="/civicsignal?new=1"
                    onClick={closeMenu}
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    + Report Issue
                  </Link>
                </div>
              </div>
            </nav>

            {/* Right Hover-Synced Photographic Media Column (mounts only when menuOpen) */}
            <div className="hidden md:flex md:w-1/2 relative flex-col justify-between p-10 lg:p-12 bg-[var(--cg-ink)] text-[var(--cg-cream)] overflow-hidden">
              {/* Hover-Synced Photographic Backdrop */}
              <motion.div
                key={previewMeta.src}
                initial={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 0.4, scale: 1.03 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 pointer-events-none"
              >
                <Image
                  src={previewMeta.src}
                  alt={previewMeta.caption}
                  fill
                  sizes="50vw"
                  loading="eager"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/65 to-[#7A0404]/55" />
              </motion.div>

              {/* Top Telemetry Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-3">
                <div className="flex items-center gap-2.5">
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
                  <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-[var(--cg-coral)] text-[var(--cg-ink)] font-semibold">
                    {previewMeta.tag}
                  </span>
                </div>
                {user ? (
                  <Link
                    href="/profile"
                    onClick={closeMenu}
                    className="px-2.5 py-1 bg-black/50 border border-white/25 text-xs font-mono hover:border-[var(--cg-coral)]"
                  >
                    {user.name} · {user.role.toUpperCase()}
                  </Link>
                ) : (
                  <Link
                    href="/profile"
                    onClick={closeMenu}
                    className="px-2.5 py-1 bg-[var(--cg-coral)] text-[var(--cg-ink)] text-xs font-mono font-semibold hover:bg-[var(--cg-coral-hover)]"
                  >
                    Sign In / Register
                  </Link>
                )}
              </div>

              {/* Bottom Editorial Caption + Compact Anatomy Rig */}
              <div className="relative z-10 space-y-5 mt-auto">
                <div>
                  <p className="font-editorial italic text-2xl lg:text-3xl text-[var(--cg-cream)] leading-snug">
                    {previewMeta.caption}
                  </p>
                  <p className="mt-1.5 text-xs font-mono uppercase tracking-widest text-[var(--cg-coral)]">
                    CommonGround · Civic Intelligence &amp; Open-Space OS
                  </p>
                </div>

                <div className="max-w-md">
                  <AnatomyCivicRig
                    signalCount={signals.length}
                    parkabilityCount={parkabilityCount}
                    civicCount={civicCount}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
