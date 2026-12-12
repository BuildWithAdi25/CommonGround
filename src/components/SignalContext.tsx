"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { CommunitySignal } from "@/lib/types";
import { loadSignals, resetSignals, saveSignals } from "@/lib/storage";
import { SEED_SIGNALS } from "@/lib/seedData";
import { SignalDetailModal } from "./SignalDetailModal";

interface SignalContextValue {
  signals: CommunitySignal[];
  isLoaded: boolean;
  addSignal: (signal: CommunitySignal) => void;
  resetDemoData: () => void;
  selectedSignal: CommunitySignal | null;
  setSelectedSignal: (signal: CommunitySignal | null) => void;
}

const SignalContext = createContext<SignalContextValue | undefined>(undefined);

export function SignalProvider({ children }: { children: React.ReactNode }) {
  const [signals, setSignals] = useState<CommunitySignal[]>(SEED_SIGNALS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedSignal, setSelectedSignal] = useState<CommunitySignal | null>(
    null
  );

  useEffect(() => {
    const loaded = loadSignals();
    setSignals(loaded);
    setIsLoaded(true);
  }, []);

  const addSignal = (signal: CommunitySignal) => {
    setSignals((prev) => {
      const next = [signal, ...prev];
      saveSignals(next);
      return next;
    });
  };

  const resetDemoData = () => {
    const fresh = resetSignals();
    setSignals(fresh);
  };

  return (
    <SignalContext.Provider
      value={{
        signals,
        isLoaded,
        addSignal,
        resetDemoData,
        selectedSignal,
        setSelectedSignal,
      }}
    >
      {children}
      {selectedSignal && (
        <SignalDetailModal
          signal={selectedSignal}
          onClose={() => setSelectedSignal(null)}
        />
      )}
    </SignalContext.Provider>
  );
}

export function useSignals() {
  const ctx = useContext(SignalContext);
  if (!ctx) {
    throw new Error("useSignals must be used within a SignalProvider");
  }
  return ctx;
}
