"use client";

import React, { useSyncExternalStore } from "react";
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
      className="fixed bottom-20 md:bottom-4 right-4 left-4 md:left-20 max-w-md z-40 bg-[var(--cg-ink)] text-[var(--cg-cream)] border border-white/20 p-4 shadow-lg space-y-3"
    >
      <p className="text-xs leading-relaxed text-[var(--cg-cream)]/90">
        CommonGround uses essential session cookies and local preferences. See
        our{" "}
        <Link href="/privacy" className="underline text-[var(--cg-coral)]">
          Privacy Policy
        </Link>
        .
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleChoice("accepted")}
          className="px-3.5 py-1.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] text-xs font-semibold cursor-pointer"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => handleChoice("declined")}
          className="px-3.5 py-1.5 border border-white/30 text-xs font-medium cursor-pointer"
        >
          Decline
        </button>
      </div>
    </div>
  );
}
