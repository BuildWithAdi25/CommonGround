"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

/**
 * Replicates the Monument.tv crimson-to-coral 0% -> 100% preloader
 * and smooth curtain wipe when switching routes, respecting reduced motion.
 */
export function PageTransitionCurtain() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"preloader" | "route" | "idle">(
    "preloader"
  );
  const [percent, setPercent] = useState(0);
  const preloaderDoneRef = useRef(false);
  const prevPathRef = useRef(pathname);

  // Initial 0% -> 100% preloader (skipped quickly under prefers-reduced-motion)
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

    let frame = 0;
    const totalFrames = 20;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      frame += 1;
      const next = Math.min(100, Math.round((frame / totalFrames) * 100));
      setPercent(next);
      if (next >= 100) {
        clearInterval(interval);
        finishTimer = setTimeout(() => {
          preloaderDoneRef.current = true;
          setPhase("idle");
        }, 180);
      }
    }, 22);
    return () => {
      clearInterval(interval);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, []);

  // Brief coral curtain wipe on route change (scheduled via timer callbacks)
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
      hideTimer = setTimeout(() => setPhase("idle"), 320);
    }, 0);

    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [pathname]);

  const isCoral = percent >= 85 || phase === "route";

  return (
    <AnimatePresence>
      {phase !== "idle" && (
        <motion.div
          key={phase === "preloader" ? "preloader" : `route-${pathname}`}
          initial={{ y: 0 }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 z-[100] flex items-center justify-between px-6 sm:px-10 lg:px-14 pointer-events-none transition-colors duration-300 ${
            isCoral
              ? "bg-chevron-coral text-[var(--cg-cream)]"
              : "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
          }`}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 2.5rem",
            backgroundColor: isCoral ? "#F2542D" : "#7A0404",
            color: "#F5ECE0",
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <span className="text-xs font-sans tracking-wide opacity-80">
            Loading
          </span>

          <div className="font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.84] text-center tracking-tight">
            COMMON
            <br />
            GROUND
          </div>

          <span className="text-xs font-mono tracking-widest opacity-80">
            {phase === "preloader" ? `${percent}%` : "100%"}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
