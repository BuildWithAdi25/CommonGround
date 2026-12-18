"use client";

import React from "react";
import { motion } from "motion/react";
import { TopographicPattern } from "@/components/TopographicPattern";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CommonGround"
      className="relative overflow-hidden min-h-screen w-full bg-[var(--cg-crimson)] text-[var(--cg-cream)] flex items-center justify-between px-6 sm:px-10 lg:px-14"
    >
      <TopographicPattern variant="crimson" />

      <span className="relative z-10 text-xs font-sans tracking-wide opacity-85">
        Loading
      </span>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.82] text-center tracking-tight"
      >
        COMMON
        <br />
        GROUND
      </motion.div>

      <span className="relative z-10 text-xs font-mono tracking-widest opacity-85">
        ...
      </span>
    </div>
  );
}
