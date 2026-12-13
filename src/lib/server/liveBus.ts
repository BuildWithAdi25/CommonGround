import { LiveEvent, LiveEventType } from "@/lib/types";

type LiveListener = (event: LiveEvent) => void;

interface LiveBus {
  subscribe: (listener: LiveListener) => () => void;
  emit: (event: LiveEvent) => void;
  publish: (type: LiveEventType, payload: unknown) => void;
}

declare global {
  var __cgLiveBus: LiveBus | undefined;
}

function createLiveBus(): LiveBus {
  const listeners = new Set<LiveListener>();

  return {
    subscribe(listener: LiveListener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(event: LiveEvent) {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch {
          // Isolate listener errors so one broken stream never impacts others
        }
      }
    },
    publish(type: LiveEventType, payload: unknown) {
      this.emit({
        type,
        payload,
        timestamp: new Date().toISOString(),
      });
    },
  };
}

export const liveBus: LiveBus =
  globalThis.__cgLiveBus ?? (globalThis.__cgLiveBus = createLiveBus());
