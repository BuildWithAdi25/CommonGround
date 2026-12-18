import { SaasPlan } from "./types";

export const FX_TO_USD: Record<string, number> = {
  USD: 1,
  INR: 0.012,
  GBP: 1.27,
  SGD: 0.75,
  JPY: 0.0067,
  EUR: 1.09,
  AUD: 0.65,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  INR: "₹",
  GBP: "£",
  SGD: "S$",
  JPY: "¥",
  EUR: "€",
  AUD: "A$",
};

export function toUsd(amount: number, currency: string): number {
  const code = (currency || "USD").toUpperCase();
  const rate = FX_TO_USD[code] ?? 1;
  return Math.round(amount * rate * 100) / 100;
}

export function formatMoney(amount: number, currency: string): string {
  const code = (currency || "USD").toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const safe = Number.isFinite(amount) ? amount : 0;

  if (code === "JPY") {
    return `${symbol}${Math.round(safe).toLocaleString("en-US")}`;
  }

  if (Number.isInteger(safe)) {
    return `${symbol}${safe.toLocaleString("en-US")}`;
  }

  return `${symbol}${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const SAAS_PLANS: SaasPlan[] = [
  {
    id: "visitor-free",
    audience: "visitor",
    name: "Visitor Free",
    tagline: "Free forever for everyday discovery, live crowd checks, and civic reports.",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    currency: "USD",
    features: [
      "Discovery across all open spaces & cities",
      "Live occupancy & check-in feed",
      "Saved places & Date / Anniversary vibe filtering",
      "Parkability & CivicSignal community reports",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 0,
    platformFeePct: 0,
  },
  {
    id: "visitor-plus",
    audience: "visitor",
    name: "Local Pass",
    tagline: "Optional group & turf perks for frequent weekend players.",
    monthlyPriceUsd: 3,
    annualPriceUsd: 29,
    currency: "USD",
    features: [
      "10% member perk on private turf & court slots",
      "Priority waitlist for weekend group bookings",
      "Saved city & vibe alerts",
      "Zero booking convenience fees",
    ],
    discountPct: 10,
    includedDayPasses: 1,
    maxListings: 0,
    platformFeePct: 0,
    highlighted: true,
  },
  {
    id: "visitor-pro",
    audience: "visitor",
    name: "Visitor Pro",
    tagline: "Built for frequent runners, photographers, and group organizers.",
    monthlyPriceUsd: 19,
    annualPriceUsd: 182,
    currency: "USD",
    features: [
      "35% member discount on all reservable slots",
      "6 complimentary day passes per billing cycle",
      "Multi-city group booking flexibility",
      "Exportable visit receipts & civic impact log",
    ],
    discountPct: 35,
    includedDayPasses: 6,
    maxListings: 0,
    platformFeePct: 0,
  },
  {
    id: "operator-starter",
    audience: "operator",
    name: "Operator Starter",
    tagline: "List 1 venue free with WhatsApp-free slot requests.",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    currency: "USD",
    features: [
      "1 active or claimed venue listing",
      "WhatsApp-free slot & reservation requests",
      "Real-time check-in & occupancy management",
      "6% standard platform transaction fee",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 1,
    platformFeePct: 6,
  },
  {
    id: "operator-growth",
    audience: "operator",
    name: "Operator Growth",
    tagline: "Scale up to 5 venues with QR gate check-in and dynamic pricing.",
    monthlyPriceUsd: 19,
    annualPriceUsd: 182,
    currency: "USD",
    features: [
      "Up to 5 active venue listings",
      "2% platform transaction fee",
      "QR gate check-in & dynamic weekday/weekend pricing",
      "Featured badge eligibility & Verified Host badge",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 5,
    platformFeePct: 2,
    highlighted: true,
  },
  {
    id: "operator-enterprise",
    audience: "operator",
    name: "Operator Pro / Promoted",
    tagline: "Unlimited venues, 0% fee, and top placement in Date & City feeds.",
    monthlyPriceUsd: 49,
    annualPriceUsd: 470,
    currency: "USD",
    features: [
      "Unlimited venue listings across cities",
      "0% platform transaction fee (100% net revenue)",
      "Top placement in Date Night, Anniversary & Explore feeds",
      "Priority revenue & occupancy analytics",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 9999,
    platformFeePct: 0,
  },
];

export function getPlanById(planId: string): SaasPlan | undefined {
  return SAAS_PLANS.find((p) => p.id === planId);
}
