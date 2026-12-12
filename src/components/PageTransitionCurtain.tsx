"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

/**
 * Replicates the Monument.tv crimson-to-coral 0% -> 100% preloader
 * and smooth curtain wipe when switching routes.
 */
export function PageTransitionCurtain() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"preloader" | "route" | "idle">(
    "preloader"
  );
  const [percent, setPercent] = useState(0);

  // Initial 0% -> 100% preloader
  useEffect(() => {
    if (phase !== "preloader") return;
    let frame = 0;
    const totalFrames = 24;
    const interval = setInterval(() => {
      frame += 1;
      const next = Math.min(100, Math.round((frame / totalFrames) * 100));
      setPercent(next);
      if (next >= 100) {
        clearInterval(interval);
        setTimeout(() => setPhase("idle"), 220);
      }
    }, 24);
    return () => clearInterval(interval);
  }, [phase]);

  // Brief coral curtain wipe on route change
  useEffect(() => {
    if (phase === "preloader") return;
    setPhase("route");
    const timer = setTimeout(() => setPhase("idle"), 360);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 z-[100] flex items-center justify-between px-6 sm:px-10 lg:px-14 pointer-events-none transition-colors duration-300 ${
            isCoral
              ? "bg-chevron-coral text-[var(--cg-cream)]"
              : "bg-[var(--cg-crimson)] text-[var(--cg-cream)]"
          }`}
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
