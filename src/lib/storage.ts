import { SEED_SIGNALS } from "./seedData";
import { CommunitySignal } from "./types";

const STORAGE_KEY = "commonground_signals_v1";

export function loadSignals(): CommunitySignal[] {
  if (typeof window === "undefined") return SEED_SIGNALS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
      return SEED_SIGNALS;
    }
    const parsed = JSON.parse(raw) as CommunitySignal[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
      return SEED_SIGNALS;
    }
    return parsed;
  } catch {
    return SEED_SIGNALS;
  }
}

export function saveSignals(signals: CommunitySignal[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(signals));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function resetSignals(): CommunitySignal[] {
  if (typeof window === "undefined") return SEED_SIGNALS;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SIGNALS));
  } catch {
    // Ignore
  }
  return SEED_SIGNALS;
}

/**
 * Compress an uploaded image file to a small JPEG data URL (max 720px, 0.7 quality)
 * so it persists reliably in browser LocalStorage without exceeding quota.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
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
