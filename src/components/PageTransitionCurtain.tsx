"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { TopographicPattern } from "@/components/TopographicPattern";

/**
 * Rising faceted vermilion topographic preloader (0% -> 100%, ~410ms total)
 * and diagonal-edged route-to-route transition wipe, non-blocking (pointer-events-none)
 * and immediately skipped under prefers-reduced-motion.
 */
export function PageTransitionCurtain() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"preloader" | "route" | "idle">(
    "preloader"
  );
  const [percent, setPercent] = useState(0);
  const preloaderDoneRef = useRef(false);
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const doneTimer = setTimeout(() => {
        preloaderDoneRef.current = true;
        setPercent(100);
        setPhase("idle");
      }, 0);
      return () => clearTimeout(doneTimer);
    }

    let step = 0;
    const totalSteps = 10;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      step += 1;
      const next = Math.min(100, Math.round((step / totalSteps) * 100));
      setPercent(next);
      if (next >= 100) {
        clearInterval(interval);
        finishTimer = setTimeout(() => {
          preloaderDoneRef.current = true;
          setPhase("idle");
        }, 40);
      }
    }, 15);

    return () => {
      clearInterval(interval);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, []);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    if (!preloaderDoneRef.current) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const showTimer = setTimeout(() => {
      setPhase("route");
      hideTimer = setTimeout(() => setPhase("idle"), 190);
    }, 0);

    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [pathname]);

  // Compute faceted ridge polygon rising from bottom (100%) to top (0%)
  const progress = phase === "route" ? 1 : percent / 100;
  const baseTop = 108 - progress * 124;
  const p0 = Math.max(0, baseTop + 6).toFixed(1);
  const p1 = Math.max(0, baseTop - 3).toFixed(1);
  const p2 = Math.max(0, baseTop + 8).toFixed(1);
  const p3 = Math.max(0, baseTop - 6).toFixed(1);
  const p4 = Math.max(0, baseTop + 4).toFixed(1);
  const p5 = Math.max(0, baseTop - 2).toFixed(1);
  const risingClipPath = `polygon(0% ${p0}%, 19% ${p1}%, 41% ${p2}%, 68% ${p3}%, 87% ${p4}%, 100% ${p5}%, 100% 100%, 0% 100%)`;

  return (
    <AnimatePresence>
      {phase !== "idle" && (
        <motion.div
          key={phase === "preloader" ? "preloader" : `route-${pathname}`}
          initial={phase === "route" ? { y: "100%" } : { y: 0 }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{
            duration: 0.22,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="fixed inset-0 z-[100] pointer-events-none select-none overflow-x-clip bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
          style={{ pointerEvents: "none" }}
          aria-hidden="true"
        >
          {/* Inner clipped topographic layers */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <TopographicPattern variant="crimson" />

            {/* Rising faceted vermilion topographic layer */}
            <div
              className="absolute inset-0 bg-[var(--cg-coral)] transition-[clip-path] duration-75 ease-out pointer-events-none"
              style={{
                clipPath:
                  phase === "route"
                    ? "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)"
                    : risingClipPath,
              }}
            >
              <TopographicPattern variant="vermilion" />
            </div>
          </div>

          {/* Diagonal trailing shadow edge during route transition wipe (unclipped vertically) */}
          {phase === "route" && (
            <div
              className="absolute inset-x-0 -bottom-7 h-8 bg-[var(--cg-ink)] pointer-events-none"
              style={{
                clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 40%)",
                opacity: 0.38,
              }}
            />
          )}

          {/* Foreground Loading + Stacked Wordmark + Percentage */}
          <div className="relative z-10 h-full w-full flex items-center justify-between px-6 sm:px-10 lg:px-14">
            <span className="text-xs font-sans tracking-wide text-[var(--cg-cream)]/90">
              {phase === "preloader" ? "Loading" : "Transitioning"}
            </span>

            <div className="font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.82] text-center tracking-tight text-[var(--cg-cream)]">
              COMMON
              <br />
              GROUND
            </div>

            <span className="text-xs font-mono tracking-widest text-[var(--cg-cream)]/90 tabular-nums">
              {phase === "preloader" ? `${percent}%` : "100%"}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
