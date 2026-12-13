"use client";

import React, { useState } from "react";
import { motion } from "motion/react";

interface AnatomyCivicRigProps {
  signalCount: number;
  parkabilityCount: number;
  civicCount: number;
}

/**
 * Interactive isometric SVG figure inspired by the Anatomy skill:
 * A physical Civic Signal & Parkability Station on a machined base plate,
 * with 4-tone isometric shading, dial gauge needle, and interactive probe.
 */
export function AnatomyCivicRig({
  signalCount,
  parkabilityCount,
  civicCount,
}: AnatomyCivicRigProps) {
  const [activeMode, setActiveMode] = useState<"parkability" | "civicsignal">(
    "parkability"
  );
  const [pressed, setPressed] = useState(false);

  const comfortRatio =
    signalCount > 0 ? Math.round((parkabilityCount / signalCount) * 100) : 62;
  const needleAngle =
    activeMode === "parkability"
      ? -45 + (comfortRatio / 100) * 90
      : -45 + ((100 - comfortRatio) / 100) * 90;

  const toggleMode = () => {
    setPressed(true);
    setActiveMode((m) =>
      m === "parkability" ? "civicsignal" : "parkability"
    );
    setTimeout(() => setPressed(false), 260);
  };

  return (
    <figure className="w-full bg-[var(--cg-ink)] text-[var(--cg-cream)] border border-[var(--cg-border-light)] p-4 sm:p-5 select-none">
      {/* Card Header */}
      <div className="flex items-center justify-between text-xs font-mono opacity-75 mb-3">
        <span>Fig 1</span>
        <span>Civic Signal Rig · Live</span>
      </div>

      {/* Isometric SVG */}
      <div
        className="relative w-full aspect-[16/10] flex items-center justify-center cursor-pointer"
        onClick={toggleMode}
        role="button"
        tabIndex={0}
        aria-pressed={activeMode === "civicsignal"}
        aria-label="Toggle isometric civic signal rig mode"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleMode();
          }
        }}
      >
        <svg
          viewBox="0 0 420 260"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Base Plate (4-tone isometric slab) */}
          <polygon
            points="210,195 360,120 210,45 60,120"
            fill="#24201E"
            stroke="#3D3531"
            strokeWidth="1"
          />
          <polygon
            points="60,120 210,195 210,213 60,138"
            fill="#171412"
            stroke="#2E2825"
            strokeWidth="1"
          />
          <polygon
            points="210,195 360,120 360,138 210,213"
            fill="#1D1917"
            stroke="#2E2825"
            strokeWidth="1"
          />
          {/* Corner Screws */}
          {[
            [210, 55],
            [342, 120],
            [210, 185],
            [78, 120],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="2.2" fill="#524843" />
              <circle cx={cx} cy={cy} r="0.9" fill="#111111" />
            </g>
          ))}

          {/* Left Rail & Carriage (Parkability) */}
          <polygon
            points="125,135 185,105 185,82 125,112"
            fill="#457B8C"
            stroke="#111111"
            strokeWidth="0.8"
          />
          <polygon
            points="125,112 185,82 205,92 145,122"
            fill="#5D99AC"
            stroke="#111111"
            strokeWidth="0.8"
          />
          <polygon
            points="145,122 205,92 205,115 145,145"
            fill="#2F5966"
            stroke="#111111"
            strokeWidth="0.8"
          />

          {/* Interactive Plunger / Probe */}
          <motion.g
            animate={{ y: pressed ? 6 : 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
          >
            <polygon
              points="155,95 175,85 175,58 155,68"
              fill={activeMode === "parkability" ? "#F5ECE0" : "#8A7E78"}
            />
            <polygon
              points="155,68 175,58 187,64 167,74"
              fill="#FFFFFF"
            />
            <polygon
              points="167,74 187,64 187,91 167,101"
              fill="#C7BDB2"
            />
          </motion.g>

          {/* Right Dial Housing (CivicSignal) */}
          <polygon
            points="230,145 290,115 290,65 230,95"
            fill="#7A0404"
            stroke="#111111"
            strokeWidth="0.8"
          />
          <polygon
            points="230,95 290,65 312,76 252,106"
            fill="#F2542D"
            stroke="#111111"
            strokeWidth="0.8"
          />
          <polygon
            points="252,106 312,76 312,126 252,156"
            fill="#590202"
            stroke="#111111"
            strokeWidth="0.8"
          />

          {/* Dial Face & Animated Needle (centered on crimson housing) */}
          <ellipse
            cx="260"
            cy="115"
            rx="16"
            ry="20"
            fill="#F5ECE0"
            stroke="#111111"
            strokeWidth="1.2"
          />
          <motion.g
            animate={{ rotate: needleAngle }}
            transition={{ type: "spring", stiffness: 180, damping: 18 }}
            style={{ originX: "260px", originY: "115px" }}
          >
            <line
              x1="260"
              y1="115"
              x2="260"
              y2="99"
              stroke="#F2542D"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </motion.g>
          <circle cx="260" cy="115" r="2.6" fill="#111111" />

          {/* Connecting Conduit Wire */}
          <path
            d="M 185 118 C 205 128, 215 130, 230 122"
            fill="none"
            stroke="#F2A341"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="185" cy="118" r="2.5" fill="#F2A341" />
          <circle cx="230" cy="122" r="2.5" fill="#F2A341" />
        </svg>
      </div>

      {/* Card Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono pt-3 border-t border-[var(--cg-border-light)]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveMode("parkability")}
            className={`px-2 py-0.5 cursor-pointer transition-colors ${
              activeMode === "parkability"
                ? "bg-[var(--cg-teal)] text-[var(--cg-cream)]"
                : "bg-white/10 text-[var(--cg-cream)]/70 hover:text-[var(--cg-cream)]"
            }`}
          >
            Parkability
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("civicsignal")}
            className={`px-2 py-0.5 cursor-pointer transition-colors ${
              activeMode === "civicsignal"
                ? "bg-[var(--cg-coral)] text-[var(--cg-ink)] font-semibold"
                : "bg-white/10 text-[var(--cg-cream)]/70 hover:text-[var(--cg-cream)]"
            }`}
          >
            CivicSignal
          </button>
        </div>
        <span className="text-[var(--cg-coral)] font-semibold">
          {activeMode === "parkability"
            ? `${parkabilityCount} OBS (${comfortRatio}%)`
            : `${civicCount} REPORTS`}
        </span>
      </div>
    </figure>
  );
}
