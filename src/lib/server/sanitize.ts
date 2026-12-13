/**
 * Input sanitization & validation utilities.
 */

export function sanitizeString(input: unknown, maxLen = 500): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>?/gm, "") // strip HTML tags
    .replace(/[\u0000-\u001F\u007F]/g, "") // strip control chars
    .trim()
    .slice(0, maxLen);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function getLocalTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidTimeStr(timeStr: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr);
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color);
}

const RASTER_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;

export function isValidImageDataUrl(
  input: unknown,
  maxBytes = 500 * 1024
): boolean {
  if (typeof input !== "string") return false;
  const trimmed = input.trim();
  const match = RASTER_DATA_URL_RE.exec(trimmed);
  if (!match) return false;
  const base64Body = match[2];
  if (!base64Body || base64Body.length % 4 === 1) return false;
  const padding = base64Body.endsWith("==")
    ? 2
    : base64Body.endsWith("=")
    ? 1
    : 0;
  const byteLength = Math.floor((base64Body.length * 3) / 4) - padding;
  return byteLength > 0 && byteLength <= maxBytes;
}

export function sanitizeImageDataUrl(
  input: unknown,
  maxBytes = 500 * 1024
): string | undefined {
  if (typeof input !== "string" || !input.trim()) return undefined;
  const trimmed = input.trim();
  return isValidImageDataUrl(trimmed, maxBytes) ? trimmed : undefined;
}

export function sanitizeEnum<T extends string>(
  input: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  if (typeof input !== "string") return fallback;
  const clean = sanitizeString(input, 80);
  return (allowed as readonly string[]).includes(clean)
    ? (clean as T)
    : fallback;
}

export function sanitizeEnumArray<T extends string>(
  input: unknown,
  allowed: readonly T[],
  maxItems = 20
): T[] {
  if (!Array.isArray(input)) return [];
  const allowedSet = new Set<string>(allowed);
  const out: T[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const clean = sanitizeString(item, 80);
    if (allowedSet.has(clean) && !out.includes(clean as T)) {
      out.push(clean as T);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeNumber(
  input: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
