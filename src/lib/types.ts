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

export const NEIGHBOURHOOD_NAME = "Kamala Nehru Park / Deccan, Pune";
