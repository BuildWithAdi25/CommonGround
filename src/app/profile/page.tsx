"use client";

import React, { useState } from "react";
import { User, RotateCcw, Database, Info, CheckCircle2 } from "lucide-react";
import { useSignals } from "@/components/SignalContext";
import { NEIGHBOURHOOD_NAME } from "@/lib/types";

export default function ProfilePage() {
  const { signals, resetDemoData } = useSignals();
  const [resetDone, setResetDone] = useState(false);

  const userCount = signals.filter((s) => !s.isDemo).length;
  const demoCount = signals.filter((s) => s.isDemo).length;

  const handleReset = () => {
    resetDemoData();
    setResetDone(true);
    setTimeout(() => setResetDone(false), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cg-crimson)]">
          <User className="w-4 h-4" />
          Guest Profile &amp; Demo Mode
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--cg-ink)] mt-1">
          Local Demo Settings
        </h1>
        <p className="text-sm text-[var(--cg-muted)] mt-1">
          Active neighbourhood: {NEIGHBOURHOOD_NAME}
        </p>
      </div>

      <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-[var(--cg-crimson)] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-heading text-lg font-bold text-[var(--cg-ink)]">
              Device-Only Persistence
            </h2>
            <p className="text-sm text-[var(--cg-muted)] mt-1 leading-relaxed">
              CommonGround runs in guest mode with no login required. Your
              observations and civic reports are stored in your browser&apos;s
              LocalStorage and persist across page refreshes on this device.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="rounded-2xl bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4">
            <div className="text-xs text-[var(--cg-muted)]">Your Submissions</div>
            <div className="font-heading text-2xl font-bold text-[var(--cg-crimson)] mt-1">
              {userCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--cg-cream)] border border-[var(--cg-border)] p-4">
            <div className="text-xs text-[var(--cg-muted)]">Seeded Sample Entries</div>
            <div className="font-heading text-2xl font-bold text-[var(--cg-ink)] mt-1">
              {demoCount}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-[var(--cg-border)] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[var(--cg-teal)] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-heading text-lg font-bold text-[var(--cg-ink)]">
              Reset Demo Data
            </h2>
            <p className="text-sm text-[var(--cg-muted)] mt-1">
              Restore the initial 6 illustrative sample entries for Kamala Nehru
              Park / Deccan, Pune and clear any locally added submissions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--cg-coral)] text-white text-sm font-semibold hover:bg-[var(--cg-coral-hover)] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Demo Data
          </button>
          {resetDone && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--cg-crimson)]">
              <CheckCircle2 className="w-4 h-4" />
              Demo data restored!
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
