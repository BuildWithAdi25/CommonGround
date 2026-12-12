"use client";

import React from "react";
import { motion } from "motion/react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CommonGround"
      className="min-h-screen w-full bg-[var(--cg-crimson)] text-[var(--cg-cream)] flex items-center justify-between px-6 sm:px-10 lg:px-14"
    >
      <span className="text-xs font-sans tracking-wide opacity-80">
        Loading
      </span>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.84] text-center tracking-tight"
      >
        COMMON
        <br />
        GROUND
      </motion.div>

      <span className="text-xs font-mono tracking-widest opacity-80">...</span>
    </div>
  );
}
