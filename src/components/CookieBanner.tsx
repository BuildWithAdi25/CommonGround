"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";

const CONSENT_KEY = "cg_cookie_consent_v1";
const CONSENT_EVENT = "cg-cookie-consent-change";

function subscribeConsent(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CONSENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CONSENT_EVENT, callback);
  };
}

function getConsentSnapshot(): string {
  try {
    return window.localStorage.getItem(CONSENT_KEY) ? "hidden" : "visible";
  } catch {
    return "hidden";
  }
}

function getServerConsentSnapshot(): string {
  return "hidden";
}

export function CookieBanner() {
  const status = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot
  );
  const [manageOpen, setManageOpen] = useState(false);

  const handleChoice = (choice: "accepted" | "declined") => {
    try {
      window.localStorage.setItem(CONSENT_KEY, choice);
      window.dispatchEvent(new Event(CONSENT_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  if (status !== "visible") return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-[66px] left-2 right-2 md:bottom-4 md:left-[72px] md:right-auto md:w-full md:max-w-[300px] z-40 overflow-hidden bg-[var(--cg-cream)] text-[var(--cg-ink)] border-[1.5px] border-[var(--cg-ink)] p-2 md:p-3.5 shadow-[4px_4px_0px_rgba(17,17,17,0.18)]"
    >
      {/* Top Row: Heading + Inline Mobile Manage / Desktop Privacy Tag */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm md:text-base leading-none tracking-tight text-[var(--cg-ink)]">
          COOKIE PREFERENCES
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/privacy"
            className="md:hidden font-mono text-[9px] uppercase tracking-wider text-[var(--cg-crimson)] underline underline-offset-2"
          >
            Privacy
          </Link>
          <button
            type="button"
            onClick={() => setManageOpen((prev) => !prev)}
            aria-expanded={manageOpen}
            className="md:hidden font-mono text-[9px] uppercase tracking-wider text-[var(--cg-muted)] hover:text-[var(--cg-ink)] underline underline-offset-2 cursor-pointer"
          >
            {manageOpen ? "HIDE" : "MANAGE"}
          </button>
          <span className="hidden md:inline text-[9px] font-mono uppercase tracking-widest text-[var(--cg-muted)]">
            PRIVACY
          </span>
        </div>
      </div>

      {/* Desktop Full Description */}
      <p className="hidden md:block mt-2 text-[11px] leading-snug text-[var(--cg-muted)]">
        We use essential session cookies and local preferences to keep live
        occupancy and visit plans synced.{" "}
        <Link
          href="/privacy"
          className="underline underline-offset-2 text-[var(--cg-crimson)] hover:text-[var(--cg-coral)] font-medium"
        >
          Privacy Policy
        </Link>
        .
      </p>

      {/* Expandable Preferences Details */}
      {manageOpen && (
        <div className="mt-1.5 md:mt-2 border-t border-[var(--cg-border)] pt-1.5 text-[10px] font-mono text-[var(--cg-muted)] space-y-1">
          <div className="flex items-center justify-between">
            <span>Essential Session</span>
            <span className="text-[var(--cg-ink)] font-semibold">ALWAYS ON</span>
          </div>
          <div className="flex items-center justify-between">
            <span>City &amp; Map Preferences</span>
            <span className="text-[var(--cg-ink)] font-semibold">LOCAL</span>
          </div>
        </div>
      )}

      {/* Mobile Slim Bottom Row / Desktop 2-Col Action Grid */}
      <div className="mt-1.5 md:mt-2.5 flex items-center justify-between gap-2 md:block">
        <p className="md:hidden text-[10px] leading-tight text-[var(--cg-muted)] truncate min-w-0">
          Essential cookies &amp; local sync.
        </p>

        <div className="flex items-center gap-1.5 shrink-0 md:grid md:grid-cols-2 md:gap-2">
          <button
            type="button"
            onClick={() => handleChoice("accepted")}
            className="py-1 px-2 md:py-1.5 md:px-2.5 bg-[var(--cg-ink)] text-[var(--cg-cream)] font-display text-xs md:text-sm leading-none tracking-wide hover:bg-[var(--cg-crimson)] transition-colors cursor-pointer whitespace-nowrap"
          >
            ACCEPT ALL
          </button>
          <button
            type="button"
            onClick={() => handleChoice("declined")}
            className="py-1 px-2 md:py-1.5 md:px-2.5 bg-transparent border border-[var(--cg-ink)] text-[var(--cg-ink)] font-display text-xs md:text-sm leading-none tracking-wide hover:bg-[var(--cg-ink)]/5 transition-colors cursor-pointer whitespace-nowrap"
          >
            DECLINE
          </button>
        </div>
      </div>

      {/* Desktop Manage Preferences Toggle */}
      <button
        type="button"
        onClick={() => setManageOpen((prev) => !prev)}
        aria-expanded={manageOpen}
        className="hidden md:block mt-2 w-full text-center font-mono text-[10px] uppercase tracking-wider text-[var(--cg-muted)] hover:text-[var(--cg-ink)] underline underline-offset-2 cursor-pointer"
      >
        {manageOpen ? "HIDE PREFERENCES" : "MANAGE PREFERENCES"}
      </button>
    </div>
  );
}
