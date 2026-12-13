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
    tagline: "Essential access to open parks, trails, and live occupancy.",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    currency: "USD",
    features: [
      "Browse 34+ verified global open spaces",
      "Real-time occupancy & live check-in feed",
      "Open-access visit planning & saved places",
      "Submit Parkability & CivicSignal reports",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 0,
    platformFeePct: 0,
  },
  {
    id: "visitor-plus",
    audience: "visitor",
    name: "Visitor Plus",
    tagline: "Save 20% on paid slots and unlock monthly park day passes.",
    monthlyPriceUsd: 9,
    annualPriceUsd: 86,
    currency: "USD",
    features: [
      "20% member discount on all reservable slots",
      "2 complimentary day passes per billing cycle",
      "Priority waitlist & request-based approvals",
      "Live capacity alerts across saved cities",
    ],
    discountPct: 20,
    includedDayPasses: 2,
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
    tagline: "Launch your first open-space listings and manage live capacity.",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    currency: "USD",
    features: [
      "Up to 2 active or claimed space listings",
      "Real-time check-in & occupancy management",
      "Request-based booking approval workflow",
      "8% standard platform transaction fee",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 2,
    platformFeePct: 8,
  },
  {
    id: "operator-growth",
    audience: "operator",
    name: "Operator Growth",
    tagline: "Scale multi-venue operations with lower fees and rich analytics.",
    monthlyPriceUsd: 49,
    annualPriceUsd: 470,
    currency: "USD",
    features: [
      "Up to 15 active or claimed space listings",
      "Reduced 3% platform transaction fee",
      "Multi-currency USD normalized revenue dashboard",
      "Verified Operator badge on all owned listings",
    ],
    discountPct: 0,
    includedDayPasses: 0,
    maxListings: 15,
    platformFeePct: 3,
    highlighted: true,
  },
  {
    id: "operator-enterprise",
    audience: "operator",
    name: "Operator Enterprise",
    tagline: "Zero platform fees for municipal parks trusts & campus operators.",
    monthlyPriceUsd: 149,
    annualPriceUsd: 1430,
    currency: "USD",
    features: [
      "Unlimited space listings across cities",
      "0% platform transaction fee (100% net revenue)",
      "Dedicated civic signal triage & resolution controls",
      "Priority SLA & custom municipal reporting",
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
