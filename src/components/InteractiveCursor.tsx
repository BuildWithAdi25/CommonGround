"use client";

import React, { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

/**
 * Custom spring-animated cursor that reacts to interactive elements
 * (links, buttons, cards) on desktop fine-pointer devices.
 */
export function InteractiveCursor() {
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [active, setActive] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);
  const springX = useSpring(cursorX, { stiffness: 420, damping: 32 });
  const springY = useSpring(cursorY, { stiffness: 420, damping: 32 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!isFinePointer || prefersReduced) return;

    const onMove = (e: MouseEvent) => {
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);
      setVisible(true);

      const target = (e.target as HTMLElement | null)?.closest(
        "a, button, [role='button'], [data-cursor]"
      ) as HTMLElement | null;

      if (target) {
        setActive(true);
        setLabel(target.getAttribute("data-cursor") ?? null);
      } else {
        setActive(false);
        setLabel(null);
      }
    };

    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [cursorX, cursorY]);

  if (!visible) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 z-[90] pointer-events-none hidden md:flex items-center justify-center rounded-full border border-[var(--cg-coral)] mix-blend-difference"
      style={{
        x: springX,
        y: springY,
        translateX: "-50%",
        translateY: "-50%",
      }}
      animate={{
        width: label ? 64 : active ? 36 : 18,
        height: label ? 64 : active ? 36 : 18,
        backgroundColor: label
          ? "rgba(242, 84, 45, 0.9)"
          : active
            ? "rgba(242, 84, 45, 0.2)"
            : "transparent",
      }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {label && (
        <span className="font-display text-[11px] tracking-wider text-[var(--cg-ink)] uppercase">
          {label}
        </span>
      )}
    </motion.div>
  );
}
