import { NEIGHBOURHOOD_NAME, PriorityLevel } from "./types";

interface CategoryTemplate {
  titlePrefix: string;
  suggestedAction: string;
  mrCategory: string;
  mrAction: string;
}

const CATEGORY_TEMPLATES: Record<string, CategoryTemplate> = {
  "Litter or waste": {
    titlePrefix: "Waste accumulation",
    suggestedAction:
      "Request bin clearance and area sweeping from local park maintenance.",
    mrCategory: "कचरा व अस्वच्छता",
    mrAction: "उद्यान देखभाल विभागाकडून कचरा उचलण्याची व स्वच्छतेची विनंती करावी.",
  },
  "Damaged seating or infrastructure": {
    titlePrefix: "Damaged seating or fixture",
    suggestedAction:
      "Log a repair request with park maintenance and mark any sharp edges.",
    mrCategory: "बाकडे किंवा सुविधेचे नुकसान",
    mrAction: "दुरुस्तीची नोंद करावी आणि सुरक्षिततेसाठी तात्पुरती खूण लावावी.",
  },
  "Blocked pedestrian path": {
    titlePrefix: "Obstructed pedestrian path",
    suggestedAction:
      "Clear the obstruction or relocate materials to restore safe walking width.",
    mrCategory: "पादचारी मार्गातील अडथळा",
    mrAction: "सुरक्षित चालण्यासाठी मार्गातील अडथळा तातडीने दूर करावा.",
  },
  "Lighting concern": {
    titlePrefix: "Low or faulty lighting",
    suggestedAction:
      "Report the non-working light pole to the local ward electrical maintenance team.",
    mrCategory: "प्रकाशयोजनेची समस्या",
    mrAction: "स्थानिक विद्युत देखभाल पथकाकडे बंद दिव्यांची तक्रार नोंदवावी.",
  },
  "Water or sanitation": {
    titlePrefix: "Water or sanitation issue",
    suggestedAction:
      "Notify park caretakers to inspect the water point or sanitation facility.",
    mrCategory: "पाणी किंवा स्वच्छतागृह समस्या",
    mrAction: "पाणी किंवा स्वच्छतागृहाची तपासणी करण्यासाठी उद्यान कर्मचाऱ्यांना कळवावे.",
  },
  "Accessibility obstacle": {
    titlePrefix: "Accessibility barrier",
    suggestedAction:
      "Flag the barrier for ramp/curb leveling or obstacle removal to improve step-free access.",
    mrCategory: "प्रवेशयोग्यता अडथळा",
    mrAction: "व्हीलचेअर व ज्येष्ठ नागरिकांसाठी अडथळा दूर करून सुलभ मार्ग करावा.",
  },
  Other: {
    titlePrefix: "Neighbourhood issue",
    suggestedAction:
      "Share with local residents and park volunteers to coordinate follow-up.",
    mrCategory: "इतर नागरी समस्या",
    mrAction: "स्थानिक नागरिक व स्वयंसेवकांसोबत पाठपुराव्यासाठी शेअर करावे.",
  },
};

const PRIORITY_MR: Record<PriorityLevel, string> = {
  low: "कमी",
  medium: "मध्यम",
  high: "उच्च",
};

export function generateCivicDraft(params: {
  category: string;
  location: string;
  description: string;
  priority: PriorityLevel;
  spaceName?: string;
}) {
  const template =
    CATEGORY_TEMPLATES[params.category] ?? CATEGORY_TEMPLATES["Other"];
  const cleanSpaceName = params.spaceName?.trim() || "";
  const cleanLocation =
    params.location.trim() || cleanSpaceName || "Selected open space";
  const headerEn = cleanSpaceName || NEIGHBOURHOOD_NAME;
  const headerMr = cleanSpaceName || "सार्वजनिक ठिकाण";
  const title = `${template.titlePrefix} near ${cleanLocation}`;
  const suggestedAction = template.suggestedAction;

  const shareTextEn = [
    `CivicSignal — ${headerEn}`,
    `Issue: ${title}`,
    `Category: ${params.category}`,
    `Location: ${cleanLocation}`,
    `Priority: ${params.priority.toUpperCase()}`,
    `Details: ${params.description.trim()}`,
    `Suggested next action: ${suggestedAction}`,
    `(Community-submitted report via CommonGround)`,
  ].join("\n");

  const shareTextMr = [
    `CivicSignal — ${headerMr}`,
    `समस्या: ${template.mrCategory} (${cleanLocation})`,
    `प्राधान्य: ${PRIORITY_MR[params.priority]}`,
    `तपशील: ${params.description.trim()}`,
    `सुचवलेली कृती: ${template.mrAction}`,
    `(CommonGround द्वारे सादर केलेला कम्युनिटी अहवाल)`,
  ].join("\n");

  return {
    title,
    suggestedAction,
    shareTextEn,
    shareTextMr,
  };
}
