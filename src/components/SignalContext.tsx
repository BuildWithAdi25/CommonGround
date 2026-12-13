"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AvailabilitySlot,
  Booking,
  CommunitySignal,
  OpenSpace,
  ReservableResource,
  UserPreference,
} from "@/lib/types";
import {
  DEFAULT_PREFS,
  loadBookings,
  loadPreferences,
  loadSignals,
  resetSignals,
  saveBookings,
  savePreferences,
  saveSignals,
} from "@/lib/storage";
import { SEED_SIGNALS } from "@/lib/seedData";
import { SEED_RESOURCES, SEED_SLOTS, SEED_SPACES } from "@/lib/spacesData";
import { SignalDetailModal } from "./SignalDetailModal";

interface SignalContextValue {
  signals: CommunitySignal[];
  isLoaded: boolean;
  addSignal: (signal: CommunitySignal) => void;
  resetDemoData: () => void;
  selectedSignal: CommunitySignal | null;
  setSelectedSignal: (signal: CommunitySignal | null) => void;
  // Multi-location & OpenSpace state
  spaces: OpenSpace[];
  resources: ReservableResource[];
  slots: AvailabilitySlot[];
  selectedCity: string | null;
  setSelectedCity: (city: string | null) => void;
  // Bookings & My Visits
  bookings: Booking[];
  createBooking: (booking: Omit<Booking, "id" | "reference" | "createdAt">) => {
    ok: boolean;
    error?: string;
    booking?: Booking;
  };
  cancelBooking: (id: string) => void;
  rescheduleBooking: (
    id: string,
    visitDate: string,
    startTime: string,
    endTime: string
  ) => void;
  // Preferences
  preferences: UserPreference;
  toggleSaveSpace: (spaceId: string) => void;
}

const SignalContext = createContext<SignalContextValue | undefined>(undefined);

export function SignalProvider({ children }: { children: React.ReactNode }) {
  const [signals, setSignals] = useState<CommunitySignal[]>(SEED_SIGNALS);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [preferences, setPreferences] = useState<UserPreference>(DEFAULT_PREFS);
  const [selectedCity, setSelectedCityState] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedSignal, setSelectedSignal] = useState<CommunitySignal | null>(
    null
  );

  useEffect(() => {
    setSignals(loadSignals());
    setBookings(loadBookings());
    const prefs = loadPreferences();
    setPreferences(prefs);
    setSelectedCityState(prefs.preferredCity);

    // Sync bookings from backend API
    fetch("/api/bookings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.bookings && Array.isArray(data.bookings) && data.bookings.length > 0) {
          setBookings(data.bookings);
          saveBookings(data.bookings);
        }
      })
      .catch(() => {
        // Fallback to localStorage seamlessly
      })
      .finally(() => setIsLoaded(true));
  }, []);

  const setSelectedCity = (city: string | null) => {
    setSelectedCityState(city);
    setPreferences((prev) => {
      const next = { ...prev, preferredCity: city };
      savePreferences(next);
      return next;
    });
  };

  const toggleSaveSpace = (spaceId: string) => {
    setPreferences((prev) => {
      const exists = prev.savedSpaces.includes(spaceId);
      const savedSpaces = exists
        ? prev.savedSpaces.filter((id) => id !== spaceId)
        : [...prev.savedSpaces, spaceId];
      const next = { ...prev, savedSpaces };
      savePreferences(next);
      return next;
    });
  };

  const addSignal = (signal: CommunitySignal) => {
    setSignals((prev) => {
      const next = [signal, ...prev];
      saveSignals(next);
      return next;
    });
  };

  const createBooking = (
    input: Omit<Booking, "id" | "reference" | "createdAt">
  ) => {
    if (input.endTime <= input.startTime) {
      return { ok: false, error: "End time must be later than start time." };
    }
    // Prevent overlapping confirmed/pending reservations for the same resource
    if (input.resourceId) {
      const conflict = bookings.some(
        (b) =>
          b.resourceId === input.resourceId &&
          b.visitDate === input.visitDate &&
          b.status !== "Cancelled" &&
          b.status !== "Rejected" &&
          !(input.endTime <= b.startTime || input.startTime >= b.endTime)
      );
      if (conflict) {
        return {
          ok: false,
          error:
            "This time range overlaps with an existing reservation for this resource.",
        };
      }
    }

    const refCode = `CG-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const newBooking: Booking = {
      ...input,
      id: `bk-${Date.now()}`,
      reference: refCode,
      createdAt: new Date().toISOString(),
    };

    setBookings((prev) => {
      const next = [newBooking, ...prev];
      saveBookings(next);
      return next;
    });

    // Persist to backend API asynchronously
    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spaceId: input.spaceId,
        resourceId: input.resourceId,
        visitDate: input.visitDate,
        startTime: input.startTime,
        endTime: input.endTime,
        visitorCount: input.visitorCount,
        activity: input.activity,
        visitorName: input.visitorDetails.name,
      }),
    }).catch(() => {
      // LocalStorage fallback already saved
    });

    return { ok: true, booking: newBooking };
  };

  const cancelBooking = (id: string) => {
    setBookings((prev) => {
      const next = prev.map((b) =>
        b.id === id ? { ...b, status: "Cancelled" as const } : b
      );
      saveBookings(next);
      return next;
    });
    fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    }).catch(() => {});
  };

  const rescheduleBooking = (
    id: string,
    visitDate: string,
    startTime: string,
    endTime: string
  ) => {
    setBookings((prev) => {
      const next = prev.map((b) =>
        b.id === id
          ? {
              ...b,
              visitDate,
              startTime,
              endTime,
              status:
                b.accessType === "Request Based"
                  ? ("Pending" as const)
                  : b.status,
            }
          : b
      );
      saveBookings(next);
      return next;
    });
    fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reschedule",
        visitDate,
        startTime,
        endTime,
      }),
    }).catch(() => {});
  };

  const resetDemoData = () => {
    const fresh = resetSignals();
    setSignals(fresh);
    setBookings([]);
    saveBookings([]);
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
        spaces: SEED_SPACES,
        resources: SEED_RESOURCES,
        slots: SEED_SLOTS,
        selectedCity,
        setSelectedCity,
        bookings,
        createBooking,
        cancelBooking,
        rescheduleBooking,
        preferences,
        toggleSaveSpace,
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
