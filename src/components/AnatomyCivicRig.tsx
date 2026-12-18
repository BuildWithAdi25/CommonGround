"use client";

import React, { useState } from "react";
import { motion } from "motion/react";

interface AnatomyCivicRigProps {
  signalCount: number;
  parkabilityCount: number;
  civicCount: number;
}

/**
 * Interactive isometric civic telemetry rig:
 * Harmonizes with CommonGround's crimson, vermilion, cream, obsidian, and
 * organic topographic contour system inside both the drawer preview and Home.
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
    <figure className="relative overflow-hidden w-full bg-[var(--cg-ink)] text-[var(--cg-cream)] border-2 border-[var(--cg-border-light)] p-4 sm:p-5 select-none">
      {/* Subtle organic topographic backdrop inside telemetry card */}
      <svg
        viewBox="0 0 420 260"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
      >
        <g fill="none" stroke="#F2542D" strokeWidth="1">
          <path d="M -20 40 C 80 10, 160 85, 250 45 C 330 10, 380 65, 440 35" />
          <path d="M -20 95 C 95 65, 175 135, 265 95 C 345 60, 395 110, 440 85" />
          <path d="M -20 155 C 90 125, 180 190, 275 150 C 350 120, 395 165, 440 140" />
          <path d="M -20 215 C 105 185, 185 245, 285 210 C 355 185, 405 225, 440 205" />
        </g>
      </svg>

      {/* Card Header */}
      <div className="relative z-10 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--cg-cream)]/80 mb-3">
        <span>Fig 01 · Telemetry</span>
        <span className="inline-flex items-center gap-1.5 text-[var(--cg-coral)]">
          <span className="w-1.5 h-1.5 bg-[var(--cg-coral)]" />
          Civic Signal Rig · Live
        </span>
      </div>

      {/* Isometric SVG */}
      <div
        className="relative z-10 w-full aspect-[16/10] flex items-center justify-center cursor-pointer"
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
          {/* Organic concentric contour rings under the isometric rig */}
          <ellipse
            cx="210"
            cy="132"
            rx="178"
            ry="88"
            fill="none"
            stroke="#F5ECE0"
            strokeOpacity="0.14"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <ellipse
            cx="210"
            cy="132"
            rx="196"
            ry="98"
            fill="none"
            stroke="#F2542D"
            strokeOpacity="0.22"
            strokeWidth="1"
          />

          {/* Base Plate (4-tone isometric slab aligned to obsidian & crimson rim) */}
          <polygon
            points="210,195 360,120 210,45 60,120"
            fill="#1D1716"
            stroke="#F5ECE0"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <polygon
            points="60,120 210,195 210,213 60,138"
            fill="#590202"
            stroke="#111111"
            strokeWidth="1"
          />
          <polygon
            points="210,195 360,120 360,138 210,213"
            fill="#7A0404"
            stroke="#111111"
            strokeWidth="1"
          />

          {/* Engraved topographic elevation saddle lines on base plate */}
          <path
            d="M 118 122 C 155 96, 265 92, 302 120 C 266 148, 162 152, 118 122 Z"
            fill="none"
            stroke="#F2542D"
            strokeOpacity="0.32"
            strokeWidth="0.9"
          />
          <path
            d="M 145 122 C 172 104, 248 102, 276 120 C 248 138, 178 140, 145 122 Z"
            fill="none"
            stroke="#F5ECE0"
            strokeOpacity="0.2"
            strokeWidth="0.8"
          />

          {/* Corner Screws */}
          {[
            [210, 55],
            [342, 120],
            [210, 185],
            [78, 120],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="2.4" fill="#F2A341" fillOpacity="0.7" />
              <circle cx={cx} cy={cy} r="1" fill="#111111" />
            </g>
          ))}

          {/* Left Rail & Carriage (Parkability - Slate Teal) */}
          <polygon
            points="125,135 185,105 185,82 125,112"
            fill="#457B8C"
            stroke="#111111"
            strokeWidth="0.9"
          />
          <polygon
            points="125,112 185,82 205,92 145,122"
            fill="#619BAE"
            stroke="#111111"
            strokeWidth="0.9"
          />
          <polygon
            points="145,122 205,92 205,115 145,145"
            fill="#2E5764"
            stroke="#111111"
            strokeWidth="0.9"
          />

          {/* Interactive Plunger / Probe */}
          <motion.g
            animate={{ y: pressed ? 6 : 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
          >
            <polygon
              points="155,95 175,85 175,58 155,68"
              fill={activeMode === "parkability" ? "#F5ECE0" : "#9E9187"}
              stroke="#111111"
              strokeWidth="0.7"
            />
            <polygon
              points="155,68 175,58 187,64 167,74"
              fill="#FAF4EC"
              stroke="#111111"
              strokeWidth="0.7"
            />
            <polygon
              points="167,74 187,64 187,91 167,101"
              fill="#D4C7B9"
              stroke="#111111"
              strokeWidth="0.7"
            />
          </motion.g>

          {/* Right Dial Housing (CivicSignal - Crimson & Vermilion) */}
          <polygon
            points="230,145 290,115 290,65 230,95"
            fill="#7A0404"
            stroke="#111111"
            strokeWidth="0.9"
          />
          <polygon
            points="230,95 290,65 312,76 252,106"
            fill="#F2542D"
            stroke="#111111"
            strokeWidth="0.9"
          />
          <polygon
            points="252,106 312,76 312,126 252,156"
            fill="#590202"
            stroke="#111111"
            strokeWidth="0.9"
          />

          {/* Dial Face & Animated Needle */}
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
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </motion.g>
          <circle cx="260" cy="115" r="2.8" fill="#111111" />

          {/* Connecting Conduit Wire (Amber) */}
          <path
            d="M 185 118 C 205 128, 215 130, 230 122"
            fill="none"
            stroke="#F2A341"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="185" cy="118" r="2.6" fill="#F2A341" />
          <circle cx="230" cy="122" r="2.6" fill="#F2A341" />
        </svg>
      </div>

      {/* Card Footer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono pt-3 border-t border-[var(--cg-border-light)]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveMode("parkability")}
            className={`px-2.5 py-1 uppercase tracking-wider cursor-pointer transition-colors border ${
              activeMode === "parkability"
                ? "bg-[var(--cg-teal)] text-[var(--cg-cream)] border-[var(--cg-teal)]"
                : "bg-white/5 text-[var(--cg-cream)]/75 border-white/15 hover:text-[var(--cg-cream)]"
            }`}
          >
            Parkability
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("civicsignal")}
            className={`px-2.5 py-1 uppercase tracking-wider cursor-pointer transition-colors border ${
              activeMode === "civicsignal"
                ? "bg-[var(--cg-coral)] text-[var(--cg-ink)] border-[var(--cg-coral)] font-semibold"
                : "bg-white/5 text-[var(--cg-cream)]/75 border-white/15 hover:text-[var(--cg-cream)]"
            }`}
          >
            CivicSignal
          </button>
        </div>
        <span className="text-[var(--cg-amber)] font-semibold tracking-wider">
          {activeMode === "parkability"
            ? `${parkabilityCount} OBS (${comfortRatio}%)`
            : `${civicCount} REPORTS`}
        </span>
      </div>
    </figure>
  );
}
