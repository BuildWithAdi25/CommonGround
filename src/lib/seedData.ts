import { CommunitySignal } from "./types";

export const SEED_SIGNALS: CommunitySignal[] = [
  {
    id: "demo-park-1",
    type: "observation",
    title: "Sample: Shaded seating near the garden loop",
    description:
      "Wide paved loop with dense tree canopy. Several stone and wooden benches available along the shaded stretch.",
    category: "Park Comfort & Access",
    location: "Garden Loop",
    attributes: {
      path_surface: "Smooth",
      steps_or_curb: "None",
      path_width: "Roomy",
      seating: "Available",
      shade: "High",
      water: "Available",
      toilets: "Unknown",
      obstruction: "None",
    },
    status: "submitted",
    isDemo: true,
    createdAt: "2026-12-12T08:30:00.000Z",
  },
  {
    id: "demo-park-2",
    type: "observation",
    title: "Sample: Uneven path near the east lawn",
    description:
      "Tree roots have lifted a few paving slabs along the east lawn edge. Manageable slowly, but worth noting for strollers and wheelchairs.",
    category: "Park Comfort & Access",
    location: "East Lawn",
    attributes: {
      path_surface: "Uneven",
      steps_or_curb: "Low",
      path_width: "Narrow",
      seating: "Limited",
      shade: "Some",
      water: "Unavailable",
      toilets: "Unknown",
      obstruction: "Temporary",
    },
    status: "needs_review",
    isDemo: true,
    createdAt: "2026-12-12T07:45:00.000Z",
  },
  {
    id: "demo-park-3",
    type: "observation",
    title: "Sample: Water availability near cafe entrance",
    description:
      "Drinking water point near the cafe entrance is functioning. Toilet access was not checked during this visit.",
    category: "Park Comfort & Access",
    location: "Cafe Entrance",
    attributes: {
      path_surface: "Smooth",
      steps_or_curb: "None",
      path_width: "Roomy",
      seating: "Limited",
      shade: "Some",
      water: "Available",
      toilets: "Unknown",
      obstruction: "None",
    },
    status: "submitted",
    isDemo: true,
    createdAt: "2026-12-11T16:20:00.000Z",
  },
  {
    id: "demo-civic-1",
    type: "civic_issue",
    title: "Sample: Waste near public seating",
    description:
      "Overflowing bin and scattered plastic wrappers around the benches near the main walking path.",
    category: "Litter or waste",
    location: "Central Seating Alcove, Kamala Nehru Park",
    priority: "medium",
    suggestedAction:
      "Request routine bin clearance and a liner replacement from park maintenance.",
    shareTextEn:
      "Community Signal (Kamala Nehru Park / Deccan, Pune): Overflowing waste noted near Central Seating Alcove. Priority: Medium. Suggested action: Request routine bin clearance from park maintenance.",
    shareTextMr:
      "कम्युनिटी सिग्नल (कमला नेहरू पार्क / डेक्कन, पुणे): सेंट्रल सीटिंग अल्कॉव्हजवळ कचऱ्याची समस्या नोंदवली आहे. प्राधान्य: मध्यम. सुचवलेली कृती: उद्यान देखभाल विभागाकडून नियमित स्वच्छतेची विनंती करावी.",
    status: "submitted",
    isDemo: true,
    createdAt: "2026-12-12T06:15:00.000Z",
  },
  {
    id: "demo-civic-2",
    type: "civic_issue",
    title: "Sample: Obstructed pedestrian route",
    description:
      "Fallen branches and stacked maintenance materials are blocking half of the walkway near the north gate.",
    category: "Blocked pedestrian path",
    location: "North Gate Walkway, Kamala Nehru Park",
    priority: "high",
    suggestedAction:
      "Clear fallen branches and relocate maintenance materials to restore full walkway width.",
    shareTextEn:
      "Community Signal (Kamala Nehru Park / Deccan, Pune): Obstructed pedestrian route near North Gate Walkway. Priority: High. Suggested action: Clear fallen branches to restore safe walkway access.",
    shareTextMr:
      "कम्युनिटी सिग्नल (कमला नेहरू पार्क / डेक्कन, पुणे): नॉर्थ गेट वॉकवेवर पादचारी मार्ग अडथळायुक्त आहे. प्राधान्य: उच्च. सुचवलेली कृती: सुरक्षित चालण्यासाठी अडथळे तातडीने दूर करावेत.",
    status: "needs_review",
    isDemo: true,
    createdAt: "2026-12-11T18:10:00.000Z",
  },
  {
    id: "demo-civic-3",
    type: "civic_issue",
    title: "Sample: Damaged public bench",
    description:
      "One wooden slat on the bench facing the children's play area is loose with an exposed nail.",
    category: "Damaged seating or infrastructure",
    location: "Play Area Perimeter, Kamala Nehru Park",
    priority: "low",
    suggestedAction:
      "Schedule carpentry repair or place a temporary caution marker on the damaged bench.",
    shareTextEn:
      "Community Signal (Kamala Nehru Park / Deccan, Pune): Damaged public bench near Play Area Perimeter. Priority: Low. Suggested action: Schedule carpentry repair.",
    shareTextMr:
      "कम्युनिटी सिग्नल (कमला नेहरू पार्क / डेक्कन, पुणे): प्ले एरियाजवळील बाकड्याचे नुकसान झाले आहे. प्राधान्य: कमी. सुचवलेली कृती: दुरुस्तीचे नियोजन करावे.",
    status: "resolved",
    isDemo: true,
    createdAt: "2026-12-10T11:00:00.000Z",
  },
];
