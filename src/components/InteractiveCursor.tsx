"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

/**
 * Custom spring-animated cursor that reacts to interactive elements
 * (links, buttons, cards) on desktop fine-pointer devices.
 * State updates are guarded against redundant re-renders on mousemove.
 */
export function InteractiveCursor() {
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [active, setActive] = useState(false);

  const prevStateRef = useRef<{
    visible: boolean;
    active: boolean;
    label: string | null;
  }>({ visible: false, active: false, label: null });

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

      const target = (e.target as HTMLElement | null)?.closest(
        "a, button, [role='button'], [data-cursor]"
      ) as HTMLElement | null;

      const nextVisible = true;
      const nextActive = Boolean(target);
      const nextLabel = target ? target.getAttribute("data-cursor") ?? null : null;

      const prev = prevStateRef.current;
      if (prev.visible !== nextVisible) {
        prev.visible = nextVisible;
        setVisible(nextVisible);
      }
      if (prev.active !== nextActive) {
        prev.active = nextActive;
        setActive(nextActive);
      }
      if (prev.label !== nextLabel) {
        prev.label = nextLabel;
        setLabel(nextLabel);
      }
    };

    const onLeave = () => {
      if (prevStateRef.current.visible) {
        prevStateRef.current.visible = false;
        setVisible(false);
      }
    };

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
