export interface ProblemDescriptionCard {
  problem: string;
  what: string;
  where: string;
  when: string;
  department: string;
  currentStatus: string;
  missingInformation: string;
  nextStep: string;
}

export interface ComplaintDraftCard {
  title: string;
  description: string;
  location: string;
  datePeriod: string;
  responsibleAuthority: string;
  suggestedAction: string;
  officialWebsite: string;
  requiresUserConfirmation: boolean;
}

export interface OfficialWebsiteCard {
  title: string;
  department: string;
  description: string;
  domain: string;
  url: string;
  sourceDate: string;
  verificationStatus: 'Official Government Domain' | 'Authoritative Public Portal' | 'Grounded Web Source';
}

export interface AssistantTurnResponse {
  responseStage?: 'clarifying' | 'final_guidance';
  replyText?: string;
  understandingYourProblem: string;
  relevantInformation: string[];
  whatYouCanDo: string[];
  officialWebsiteSummary: string;
  additionalDetails: string[];
  requiredDocuments?: string[];
  verifiedContacts?: string[];
  importantNote: string;
  followUpQuestion?: string;
  spokenSummary: string;
  problemCard?: ProblemDescriptionCard;
  complaintCard?: ComplaintDraftCard;
  websiteCards: OfficialWebsiteCard[];
  agentsUsed: Array<{ id: number; name: string; categoryLabel: string }>;
  researchPerformed: boolean;
  retrievedAt: string;
}

const OFFICIAL_GOV_PATTERNS = [
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /\.ac\.in$/i,
  /\.edu\.in$/i,
  /\.gov$/i,
];

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function classifyOfficialDomain(
  rawUrl: string
): OfficialWebsiteCard['verificationStatus'] {
  const domain = extractDomain(rawUrl);
  if (!domain) return 'Grounded Web Source';
  if (OFFICIAL_GOV_PATTERNS.some((rx) => rx.test(domain))) {
    return 'Official Government Domain';
  }
  if (/\.org\.in$/i.test(domain) || /india\.gov|myscheme|digilocker|umang|scholarships/i.test(domain)) {
    return 'Authoritative Public Portal';
  }
  return 'Grounded Web Source';
}

export function prioritizeOfficialWebsiteCards(cards: OfficialWebsiteCard[]): OfficialWebsiteCard[] {
  const rank = (status: OfficialWebsiteCard['verificationStatus']): number => {
    if (status === 'Official Government Domain') return 0;
    if (status === 'Authoritative Public Portal') return 1;
    return 2;
  };
  const seen = new Set<string>();
  return cards
    .filter((c) => isSafeHttpUrl(c.url))
    .filter((c) => {
      const normalized = c.url.trim().toLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    })
    .sort((a, b) => rank(a.verificationStatus) - rank(b.verificationStatus));
}

export function detectMissingDetailsForQuery(query: string): string[] {
  const q = query.toLowerCase();
  const missing: string[] = [];

  if (/scholarship|fellowship|stipend/.test(q)) {
    if (!/(nsp|national scholarship|post matric|pre matric|pragati|saksham|cm|ugc|aicte|tn|tamil|karnataka|maharashtra|kerala)/.test(q)) {
      missing.push('Scholarship scheme name (for example: NSP Post-Matric or State Scholarship)');
    }
    if (!/(tamil nadu|andhra|telangana|kerala|karnataka|maharashtra|delhi|uttar pradesh|bihar|west bengal|gujarat|punjab|odisha|india|state)/.test(q)) {
      missing.push('State or Union Territory of application');
    }
    if (/pending|delay|stuck|status/.test(q) && !/(submitted|applied|verified|pfms|institute|nodal|under process)/.test(q)) {
      missing.push('Current status shown on the portal (for example: Pending at Institute or Under Process at PFMS)');
    }
  } else if (/garbage|road|pothole|drain|water|streetlight|sanitation|complaint/.test(q)) {
    if (!/(chennai|madurai|coimbatore|trichy|salem|ward|street|nagar|colony|village|panchayat|municipality|corporation|block|district|road name)/.test(q)) {
      missing.push('Specific street, ward, village/panchayat, or city/district to identify the local authority');
    }
  } else if (/certificate|ration|pension|welfare/.test(q)) {
    if (!/(tamil nadu|andhra|telangana|kerala|karnataka|maharashtra|delhi|state)/.test(q)) {
      missing.push('State where the certificate or service is being requested');
    }
  }

  return missing;
}

export function validateComplaintDraft(draft: Partial<ComplaintDraftCard>): string[] {
  const errors: string[] = [];
  if (!draft.title || draft.title.trim().length < 5) {
    errors.push('Complaint title must be at least 5 characters.');
  }
  if (!draft.description || draft.description.trim().length < 15) {
    errors.push('Problem description must explain the issue clearly (at least 15 characters).');
  }
  if (!draft.location || draft.location.trim().length < 3) {
    errors.push('Location is required to route the complaint to the right local authority.');
  }
  if (draft.officialWebsite && !isSafeHttpUrl(draft.officialWebsite)) {
    errors.push('Official submission website must be a valid http(s) URL.');
  }
  return errors;
}
