import { SEED_SIGNALS } from "./seedData";
import { Booking, CommunitySignal, UserPreference } from "./types";

const STORAGE_KEY = "commonground_signals_v1";
const BOOKINGS_KEY = "commonground_bookings_v1";
const PREFS_KEY = "commonground_prefs_v1";

export const DEFAULT_PREFS: UserPreference = {
  preferredCity: null,
  preferredLocality: null,
  savedSpaces: [],
  preferredActivities: [],
};

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSignals(): CommunitySignal[] {
  const storage = getSafeStorage();
  if (!storage) return SEED_SIGNALS;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      storage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
      return SEED_SIGNALS;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      storage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
      return SEED_SIGNALS;
    }
    return parsed as CommunitySignal[];
  } catch {
    return SEED_SIGNALS;
  }
}

export function saveSignals(signals: CommunitySignal[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(signals));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function resetSignals(): CommunitySignal[] {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
    } catch {
      // Ignore quota errors
    }
  }
  return SEED_SIGNALS;
}

/**
 * Compress an uploaded image file to a small JPEG data URL (max 720px, 0.7 quality)
 * so it persists reliably in browser LocalStorage and stays within the 500KB API limit.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Image compression requires a browser environment"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const maxDim = 720;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function loadBookings(): Booking[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Booking[]) : [];
  } catch {
    return [];
  }
}

export function saveBookings(bookings: Booking[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore quota errors
  }
}

export function loadPreferences(): UserPreference {
  const storage = getSafeStorage();
  if (!storage) return DEFAULT_PREFS;
  try {
    const raw = storage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreference> | null;
    if (!parsed || typeof parsed !== "object") return DEFAULT_PREFS;
    return {
      preferredCity:
        typeof parsed.preferredCity === "string" ? parsed.preferredCity : null,
      preferredLocality:
        typeof parsed.preferredLocality === "string"
          ? parsed.preferredLocality
          : null,
      savedSpaces: Array.isArray(parsed.savedSpaces)
        ? parsed.savedSpaces.filter((v): v is string => typeof v === "string")
        : [],
      preferredActivities: Array.isArray(parsed.preferredActivities)
        ? parsed.preferredActivities
        : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: UserPreference): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}
