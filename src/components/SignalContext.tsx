"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AvailabilitySlot,
  Booking,
  CheckInEvent,
  CommunitySignal,
  LiveEvent,
  OpenSpace,
  ReservableResource,
  SaasPlan,
  SessionUser,
  Subscription,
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
import { SAAS_PLANS } from "@/lib/plansData";
import { SignalDetailModal } from "./SignalDetailModal";

const BROADCAST_CHANNEL_NAME = "commonground-live";

export interface SignalContextValue {
  signals: CommunitySignal[];
  isLoaded: boolean;
  addSignal: (
    signal: CommunitySignal
  ) => Promise<{ ok: boolean; signal?: CommunitySignal; error?: string }>;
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
  createBooking: (
    booking: Omit<Booking, "id" | "reference" | "createdAt">
  ) => Promise<{ ok: boolean; error?: string; booking?: Booking }>;
  cancelBooking: (
    id: string
  ) => Promise<{ ok: boolean; error?: string; booking?: Booking }>;
  rescheduleBooking: (
    id: string,
    visitDate: string,
    startTime: string,
    endTime: string
  ) => Promise<{ ok: boolean; error?: string; booking?: Booking }>;
  // Preferences
  preferences: UserPreference;
  toggleSaveSpace: (spaceId: string) => void;
  // SaaS, Auth & Live State
  user: SessionUser | null;
  subscriptions: Subscription[];
  plans: SaasPlan[];
  recentCheckins: CheckInEvent[];
  liveConnected: boolean;
  refreshAll: () => Promise<void>;
  checkInSpace: (
    spaceId: string,
    action: "checkin" | "checkout",
    partySize?: number,
    visitorName?: string
  ) => Promise<{ ok: boolean; space?: OpenSpace; error?: string }>;
  setAuthUser: (user: SessionUser | null, subs?: Subscription[]) => void;
  addBookingFromCheckout: (booking: Booking) => void;
  updateSignalLocal: (signal: CommunitySignal) => void;
}

const SignalContext = createContext<SignalContextValue | undefined>(undefined);

export function SignalProvider({ children }: { children: React.ReactNode }) {
  const [signals, setSignals] = useState<CommunitySignal[]>(SEED_SIGNALS);
  const [spaces, setSpaces] = useState<OpenSpace[]>(SEED_SPACES);
  const [resources, setResources] =
    useState<ReservableResource[]>(SEED_RESOURCES);
  const [slots, setSlots] = useState<AvailabilitySlot[]>(SEED_SLOTS);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [preferences, setPreferences] = useState<UserPreference>(DEFAULT_PREFS);
  const [selectedCity, setSelectedCityState] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedSignal, setSelectedSignal] = useState<CommunitySignal | null>(
    null
  );

  const [user, setUser] = useState<SessionUser | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [plans, setPlans] = useState<SaasPlan[]>(SAAS_PLANS);
  const [recentCheckins, setRecentCheckins] = useState<CheckInEvent[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);

  const bcRef = useRef<BroadcastChannel | null>(null);

  const broadcastLive = useCallback((event: LiveEvent) => {
    try {
      bcRef.current?.postMessage(event);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const fetchSpaces = useCallback(async () => {
    try {
      const res = await fetch("/api/spaces?includePaused=1", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.spaces)) setSpaces(data.spaces);
      if (Array.isArray(data?.resources)) setResources(data.resources);
      if (Array.isArray(data?.slots)) setSlots(data.slots);
      if (Array.isArray(data?.recentCheckins)) {
        setRecentCheckins(data.recentCheckins);
      }
    } catch {
      // Fallback to seed spaces
    }
  }, []);

  const fetchSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/signals", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.signals)) {
        setSignals(data.signals);
        saveSignals(data.signals);
      }
    } catch {
      // Fallback to local cache
    }
  }, []);

  const fetchBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.bookings)) {
        setBookings(data.bookings);
        saveBookings(data.bookings);
      }
    } catch {
      // Fallback to localStorage seamlessly
    }
  }, []);

  const fetchAuthAndPlans = useCallback(async () => {
    try {
      const [meRes, plansRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/saas/plans", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData?.user ?? null);
        setSubscriptions(
          Array.isArray(meData?.subscriptions) ? meData.subscriptions : []
        );
      }
      if (plansRes.ok) {
        const plansData = await plansRes.json();
        if (Array.isArray(plansData?.plans) && plansData.plans.length > 0) {
          setPlans(plansData.plans);
        }
      }
    } catch {
      // Non-fatal fallback
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchSpaces(),
      fetchSignals(),
      fetchBookings(),
      fetchAuthAndPlans(),
    ]);
  }, [fetchSpaces, fetchSignals, fetchBookings, fetchAuthAndPlans]);

  // Initial async hydration & server sync (no synchronous setState in effect body)
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return;
        setSignals(loadSignals());
        setBookings(loadBookings());
        const prefs = loadPreferences();
        setPreferences(prefs);
        setSelectedCityState(prefs.preferredCity);
        return refreshAll();
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [refreshAll]);

  // Apply incoming SSE / BroadcastChannel live events
  const handleLiveEvent = useCallback(
    (evt: LiveEvent) => {
      if (!evt || typeof evt !== "object") return;
      switch (evt.type) {
        case "space:occupancy": {
          const p = evt.payload as {
            spaceId?: string;
            currentOccupancy?: number;
            capacity?: number;
            occupancyUpdatedAt?: string;
            checkin?: CheckInEvent;
          };
          if (p?.spaceId && typeof p.currentOccupancy === "number") {
            setSpaces((prev) =>
              prev.map((s) =>
                s.id === p.spaceId
                  ? {
                      ...s,
                      currentOccupancy: p.currentOccupancy!,
                      capacity: p.capacity ?? s.capacity,
                      occupancyUpdatedAt:
                        p.occupancyUpdatedAt ?? evt.timestamp,
                    }
                  : s
              )
            );
          }
          if (p?.checkin?.id) {
            const checkinItem = p.checkin;
            setRecentCheckins((prev) => {
              if (prev.some((c) => c.id === checkinItem.id)) return prev;
              return [checkinItem, ...prev].slice(0, 30);
            });
          }
          break;
        }
        case "space:updated": {
          void fetchSpaces();
          break;
        }
        case "booking:created":
        case "booking:updated": {
          void fetchBookings();
          void fetchSpaces();
          break;
        }
        case "signal:created":
        case "signal:updated": {
          void fetchSignals();
          break;
        }
        case "transaction:created": {
          void fetchAuthAndPlans();
          break;
        }
      }
    },
    [fetchAuthAndPlans, fetchBookings, fetchSignals, fetchSpaces]
  );

  // Subscribe to SSE /api/live and BroadcastChannel
  useEffect(() => {
    if (typeof window === "undefined") return;

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bcRef.current = channel;
        channel.onmessage = (msg: MessageEvent<LiveEvent>) => {
          if (msg?.data) handleLiveEvent(msg.data);
        };
      } catch {
        bcRef.current = null;
      }
    }

    let es: EventSource | null = null;
    if ("EventSource" in window) {
      try {
        es = new EventSource("/api/live");
        es.onopen = () => setLiveConnected(true);
        es.onerror = () => setLiveConnected(false);
        es.addEventListener("connected", () => setLiveConnected(true));
        es.addEventListener("update", (event) => {
          try {
            const parsed = JSON.parse((event as MessageEvent).data) as LiveEvent;
            handleLiveEvent(parsed);
          } catch {
            // Ignore malformed SSE event
          }
        });
      } catch {
        // SSE unsupported or blocked
      }
    }

    return () => {
      if (es) es.close();
      if (channel) {
        channel.close();
        bcRef.current = null;
      }
    };
  }, [handleLiveEvent]);

  const setSelectedCity = useCallback((city: string | null) => {
    setSelectedCityState(city);
    setPreferences((prev) => {
      const next = { ...prev, preferredCity: city };
      savePreferences(next);
      return next;
    });
  }, []);

  const toggleSaveSpace = useCallback((spaceId: string) => {
    setPreferences((prev) => {
      const exists = prev.savedSpaces.includes(spaceId);
      const savedSpaces = exists
        ? prev.savedSpaces.filter((id) => id !== spaceId)
        : [...prev.savedSpaces, spaceId];
      const next = { ...prev, savedSpaces };
      savePreferences(next);
      return next;
    });
  }, []);

  const updateSignalLocal = useCallback((signal: CommunitySignal) => {
    setSignals((prev) => {
      const exists = prev.some((s) => s.id === signal.id);
      const next = exists
        ? prev.map((s) => (s.id === signal.id ? signal : s))
        : [signal, ...prev];
      saveSignals(next);
      return next;
    });
  }, []);

  const addSignal = useCallback(
    async (
      signal: CommunitySignal
    ): Promise<{ ok: boolean; signal?: CommunitySignal; error?: string }> => {
      try {
        const res = await fetch("/api/signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(signal),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error ?? "Unable to submit signal to server.",
          };
        }
        const saved: CommunitySignal = data?.signal ?? signal;
        setSignals((prev) => {
          const next = [saved, ...prev.filter((s) => s.id !== saved.id)];
          saveSignals(next);
          return next;
        });
        broadcastLive({
          type: "signal:created",
          payload: { id: saved.id },
          timestamp: new Date().toISOString(),
        });
        return { ok: true, signal: saved };
      } catch {
        return { ok: false, error: "Network error while submitting signal." };
      }
    },
    [broadcastLive]
  );

  const createBooking = useCallback(
    async (
      input: Omit<Booking, "id" | "reference" | "createdAt">
    ): Promise<{ ok: boolean; error?: string; booking?: Booking }> => {
      if (input.endTime <= input.startTime) {
        return { ok: false, error: "End time must be later than start time." };
      }

      try {
        const res = await fetch("/api/bookings", {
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
            contact: input.visitorDetails.contact,
            passType: input.passType,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error ?? "Unable to complete booking.",
          };
        }

        const serverBooking: Booking = data?.booking;
        if (!serverBooking) {
          return { ok: false, error: "Invalid server booking response." };
        }

        setBookings((prev) => {
          const next = [
            serverBooking,
            ...prev.filter((b) => b.id !== serverBooking.id),
          ];
          saveBookings(next);
          return next;
        });

        broadcastLive({
          type: "booking:created",
          payload: { id: serverBooking.id, spaceId: serverBooking.spaceId },
          timestamp: new Date().toISOString(),
        });

        void fetchSpaces();
        return { ok: true, booking: serverBooking };
      } catch {
        return { ok: false, error: "Network error while creating booking." };
      }
    },
    [broadcastLive, fetchSpaces]
  );

  const cancelBooking = useCallback(
    async (
      id: string
    ): Promise<{ ok: boolean; error?: string; booking?: Booking }> => {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancel" }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error ?? "Unable to cancel booking.",
          };
        }
        const updated: Booking | undefined = data?.booking;
        if (updated) {
          setBookings((prev) => {
            const next = prev.map((b) => (b.id === id ? updated : b));
            saveBookings(next);
            return next;
          });
          broadcastLive({
            type: "booking:updated",
            payload: { id: updated.id, status: updated.status },
            timestamp: new Date().toISOString(),
          });
          void fetchSpaces();
        }
        return { ok: true, booking: updated };
      } catch {
        return { ok: false, error: "Network error while cancelling booking." };
      }
    },
    [broadcastLive, fetchSpaces]
  );

  const rescheduleBooking = useCallback(
    async (
      id: string,
      visitDate: string,
      startTime: string,
      endTime: string
    ): Promise<{ ok: boolean; error?: string; booking?: Booking }> => {
      if (endTime <= startTime) {
        return { ok: false, error: "End time must be later than start time." };
      }
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reschedule",
            visitDate,
            startTime,
            endTime,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error ?? "Unable to reschedule booking.",
          };
        }
        const updated: Booking | undefined = data?.booking;
        if (updated) {
          setBookings((prev) => {
            const next = prev.map((b) => (b.id === id ? updated : b));
            saveBookings(next);
            return next;
          });
          broadcastLive({
            type: "booking:updated",
            payload: { id: updated.id, status: updated.status },
            timestamp: new Date().toISOString(),
          });
          void fetchSpaces();
        }
        return { ok: true, booking: updated };
      } catch {
        return {
          ok: false,
          error: "Network error while rescheduling booking.",
        };
      }
    },
    [broadcastLive, fetchSpaces]
  );

  const checkInSpace = useCallback(
    async (
      spaceId: string,
      action: "checkin" | "checkout",
      partySize = 1,
      visitorName?: string
    ): Promise<{ ok: boolean; space?: OpenSpace; error?: string }> => {
      try {
        const res = await fetch(
          `/api/spaces/${encodeURIComponent(spaceId)}/checkin`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action, partySize, visitorName }),
          }
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error ?? "Unable to update live occupancy.",
          };
        }
        const updatedSpace: OpenSpace | undefined = data?.space;
        const checkinEvt: CheckInEvent | undefined = data?.checkin;
        if (updatedSpace) {
          setSpaces((prev) =>
            prev.map((s) => (s.id === updatedSpace.id ? updatedSpace : s))
          );
          if (checkinEvt) {
            setRecentCheckins((prev) => {
              if (prev.some((c) => c.id === checkinEvt.id)) return prev;
              return [checkinEvt, ...prev].slice(0, 30);
            });
          }
          broadcastLive({
            type: "space:occupancy",
            payload: {
              spaceId: updatedSpace.id,
              currentOccupancy: updatedSpace.currentOccupancy,
              capacity: updatedSpace.capacity,
              occupancyUpdatedAt: updatedSpace.occupancyUpdatedAt,
              checkin: checkinEvt
                ? {
                    id: checkinEvt.id,
                    spaceId: checkinEvt.spaceId,
                    action: checkinEvt.action,
                    partySize: checkinEvt.partySize,
                    occupancyAfter: checkinEvt.occupancyAfter,
                    createdAt: checkinEvt.createdAt,
                    visitorName: "Visitor",
                  }
                : undefined,
            },
            timestamp: new Date().toISOString(),
          });
        }
        return { ok: true, space: updatedSpace };
      } catch {
        return { ok: false, error: "Network error during check-in." };
      }
    },
    [broadcastLive]
  );

  const setAuthUser = useCallback(
    (nextUser: SessionUser | null, subs?: Subscription[]) => {
      setUser(nextUser);
      if (subs !== undefined) {
        setSubscriptions(subs);
      } else if (!nextUser) {
        setSubscriptions([]);
      }
      void fetchSpaces();
      void fetchBookings();
      if (nextUser && subs === undefined) {
        void fetchAuthAndPlans();
      }
    },
    [fetchAuthAndPlans, fetchBookings, fetchSpaces]
  );

  const addBookingFromCheckout = useCallback(
    (booking: Booking) => {
      setBookings((prev) => {
        const exists = prev.some((b) => b.id === booking.id);
        const next = exists
          ? prev.map((b) => (b.id === booking.id ? booking : b))
          : [booking, ...prev];
        saveBookings(next);
        return next;
      });
      broadcastLive({
        type: "booking:created",
        payload: { id: booking.id, spaceId: booking.spaceId },
        timestamp: new Date().toISOString(),
      });
      void fetchSpaces();
      void fetchAuthAndPlans();
    },
    [broadcastLive, fetchAuthAndPlans, fetchSpaces]
  );

  const resetDemoData = useCallback(() => {
    const freshSignals = resetSignals();
    setSignals(freshSignals);
    setPreferences(DEFAULT_PREFS);
    savePreferences(DEFAULT_PREFS);
    setSelectedCityState(null);
    saveBookings([]);
    void refreshAll();
  }, [refreshAll]);

  return (
    <SignalContext.Provider
      value={{
        signals,
        isLoaded,
        addSignal,
        resetDemoData,
        selectedSignal,
        setSelectedSignal,
        spaces,
        resources,
        slots,
        selectedCity,
        setSelectedCity,
        bookings,
        createBooking,
        cancelBooking,
        rescheduleBooking,
        preferences,
        toggleSaveSpace,
        user,
        subscriptions,
        plans,
        recentCheckins,
        liveConnected,
        refreshAll,
        checkInSpace,
        setAuthUser,
        addBookingFromCheckout,
        updateSignalLocal,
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
