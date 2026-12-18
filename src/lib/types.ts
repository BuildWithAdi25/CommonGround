export type UserRole = "user" | "operator" | "admin";

export type SignalType = "observation" | "civic_issue";
export type SignalStatus = "submitted" | "needs_review" | "resolved";
export type PriorityLevel = "low" | "medium" | "high";

export type PathSurface = "Smooth" | "Uneven" | "Gravel" | "Unknown";
export type StepsOrCurb = "None" | "Low" | "Several" | "Unknown";
export type PathWidth = "Roomy" | "Narrow" | "Unknown";
export type SeatingLevel = "Available" | "Limited" | "None" | "Unknown";
export type ShadeLevel = "High" | "Some" | "Low" | "Unknown";
export type AvailabilityStatus = "Available" | "Unavailable" | "Unknown";
export type ObstructionLevel = "None" | "Temporary" | "Significant" | "Unknown";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organizationName?: string;
}

export interface ParkabilityAttributes {
  path_surface: PathSurface;
  steps_or_curb: StepsOrCurb;
  path_width: PathWidth;
  seating: SeatingLevel;
  shade: ShadeLevel;
  water: AvailabilityStatus;
  toilets: AvailabilityStatus;
  obstruction: ObstructionLevel;
}

export interface CommunitySignal {
  id: string;
  spaceId?: string;
  type: SignalType;
  title: string;
  description: string;
  category: string;
  location: string;
  image?: string;
  priority?: PriorityLevel;
  attributes?: ParkabilityAttributes;
  suggestedAction?: string;
  shareTextEn?: string;
  shareTextMr?: string;
  status: SignalStatus;
  isDemo: boolean;
  createdAt: string;
}

export const CIVIC_CATEGORIES = [
  "Litter or waste",
  "Damaged seating or infrastructure",
  "Blocked pedestrian path",
  "Lighting concern",
  "Water or sanitation",
  "Accessibility obstacle",
  "Other",
] as const;

export type CivicCategory = (typeof CIVIC_CATEGORIES)[number];

export const SPACE_CATEGORIES = [
  "Parks and Gardens",
  "Open Grounds",
  "Waterfront",
  "Sports and Recreation",
  "Community Spaces",
  "Event Spaces",
] as const;

export type SpaceCategory = (typeof SPACE_CATEGORIES)[number];

export const ACTIVITY_CATEGORIES = [
  "Walking",
  "Cycling",
  "Picnic",
  "Group Hangout",
  "Date Night",
  "Anniversary",
  "Yoga",
  "Sports",
  "Photography",
  "Community Events",
  "Outdoor Recreation",
  "Family Visits",
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const FACILITY_OPTIONS = [
  "Seating",
  "Shade",
  "Drinking Water",
  "Washrooms",
  "Accessible Pathways",
  "Parking",
  "Lighting",
  "Sports Facilities",
] as const;

export type FacilityOption = (typeof FACILITY_OPTIONS)[number];

export type AccessType = "Open Access" | "Reservable" | "Request Based";

export type VerificationStatus =
  | "Demo Listing"
  | "Verified Operator"
  | "Community Contributed"
  | "Not Verified";

export interface SpacePricing {
  currency: string;
  baseSlotPrice: number;
  dayPassPrice: number;
  isFreeEntry: boolean;
}

export interface OpenSpace {
  id: string;
  name: string;
  category: SpaceCategory;
  city: string;
  country?: string;
  locality: string;
  address: string;
  coordinates: { lat: number; lng: number };
  description: string;
  images: string[];
  accentColor: string;
  amenities: FacilityOption[];
  activities: ActivityCategory[];
  openingHours: string;
  entryPrice: string;
  accessType: AccessType;
  verificationStatus: VerificationStatus;
  isPartnerBooked?: boolean;
  featured?: boolean;
  vibeTags?: string[];
  bestTimeToVisit?: string;
  partnerLinks?: {
    label: string;
    url: string;
    platform?: "swiggy_dineout" | "district" | "zomato" | "other";
    ctaNote?: string;
  }[];
  accessibilityHighlights: string[];
  capacity: number;
  currentOccupancy: number;
  occupancyUpdatedAt: string;
  pricing: SpacePricing;
  ownerUserId?: string;
  listingStatus?: "active" | "paused";
  isDemo: boolean;
}

export interface ReservableResource {
  id: string;
  spaceId: string;
  name: string;
  resourceType: string;
  capacity: number;
  openingHours: string;
  bookingDurationRules: string;
  isActive: boolean;
  isDemo: boolean;
}

export interface AvailabilitySlot {
  id: string;
  resourceId: string;
  date: string; // YYYY-MM-DD or "daily" for demo template
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  capacity: number;
  remainingCapacity: number;
  status: "Available" | "Booked" | "Unavailable";
  isDemo: boolean;
}

export type BookingStatus =
  | "Draft"
  | "Pending"
  | "Confirmed"
  | "Rejected"
  | "Cancelled"
  | "Completed";

export type PaymentStatus =
  | "free"
  | "pending_payment"
  | "pending_approval"
  | "paid"
  | "refunded";

export interface Booking {
  id: string;
  reference: string;
  spaceId: string;
  resourceId?: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  visitorCount: number;
  activity: ActivityCategory;
  visitorDetails: {
    name: string;
    contact?: string;
  };
  status: BookingStatus;
  accessType: AccessType;
  userId?: string;
  passType?: "slot" | "day_pass" | "open_visit";
  paymentStatus?: PaymentStatus;
  amountPaid?: number;
  currency?: string;
  discountApplied?: number;
  transactionId?: string;
  operatorNote?: string;
  updatedAt?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface CheckInEvent {
  id: string;
  spaceId: string;
  userId?: string;
  visitorName: string;
  action: "checkin" | "checkout";
  partySize: number;
  occupancyAfter: number;
  createdAt: string;
}

export interface SaasPlan {
  id: string;
  audience: "visitor" | "operator";
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  currency: "USD";
  features: string[];
  discountPct: number;
  includedDayPasses: number;
  maxListings: number;
  platformFeePct: number;
  highlighted?: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  userEmail: string;
  planId: string;
  audience: "visitor" | "operator";
  billingCycle: "monthly" | "annual";
  status: "active" | "cancelled";
  priceUsd: number;
  remainingDayPasses: number;
  startedAt: string;
  renewsAt: string;
  cancelledAt?: string;
}

export interface Transaction {
  id: string;
  reference: string;
  userId?: string;
  userEmail?: string;
  kind: "booking" | "subscription";
  bookingId?: string;
  subscriptionId?: string;
  spaceId?: string;
  ownerUserId?: string;
  amount: number;
  platformFee: number;
  netOperatorAmount: number;
  currency: string;
  amountUsd: number;
  platformFeeUsd: number;
  netOperatorAmountUsd: number;
  paymentBrand: string;
  last4: string;
  status: "succeeded" | "refunded";
  createdAt: string;
}

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  organizationName?: string;
  createdAt: string;
}

export interface DatabaseSchema {
  spaces: OpenSpace[];
  resources: ReservableResource[];
  slots: AvailabilitySlot[];
  bookings: Booking[];
  signals: CommunitySignal[];
  users: StoredUser[];
  checkins: CheckInEvent[];
  subscriptions: Subscription[];
  transactions: Transaction[];
}

export type LiveEventType =
  | "space:occupancy"
  | "space:updated"
  | "booking:created"
  | "booking:updated"
  | "signal:created"
  | "signal:updated"
  | "transaction:created";

export interface LiveEvent {
  type: LiveEventType;
  payload: unknown;
  timestamp: string;
}

export interface UserPreference {
  preferredCity: string | null;
  preferredLocality: string | null;
  savedSpaces: string[];
  preferredActivities: ActivityCategory[];
}

export const NEIGHBOURHOOD_NAME = "All Locations";
