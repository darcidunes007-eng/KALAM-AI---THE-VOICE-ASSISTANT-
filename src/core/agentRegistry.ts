export type AgentCategoryId =
  | 'A_CORE_CONVERSATIONAL'
  | 'B_GOVERNMENT_INFO'
  | 'C_EDUCATION_SCHOLARSHIP'
  | 'D_CIVIC_ASSISTANCE'
  | 'E_CITIZEN_SERVICES'
  | 'F_DOCUMENT_IMAGE'
  | 'G_RESEARCH_VERIFICATION'
  | 'H_LANGUAGE_VOICE'
  | 'I_QUALITY_SYSTEM';

export interface AgentRole {
  id: number;
  name: string;
  category: AgentCategoryId;
  categoryLabel: string;
  focus: string;
}

export const AGENT_REGISTRY: AgentRole[] = [
  // A. Core conversational agents (1-10)
  { id: 1, name: 'Intent Detection Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Classifies citizen intent and primary goal' },
  { id: 2, name: 'Conversation Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Maintains natural, empathetic citizen dialogue' },
  { id: 3, name: 'Context Management Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Preserves multi-turn state and user details' },
  { id: 4, name: 'Clarification Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Asks minimal, targeted follow-up questions' },
  { id: 5, name: 'Response Generation Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Structures clear, actionable guidance' },
  { id: 6, name: 'Follow-up Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Suggests practical next steps' },
  { id: 7, name: 'User Preference Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Applies language and accessibility settings' },
  { id: 8, name: 'Conversation Memory Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Recalls prior session facts safely' },
  { id: 9, name: 'Task Classification Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Routes between inquiry, complaint, or document' },
  { id: 10, name: 'Natural Language Agent', category: 'A_CORE_CONVERSATIONAL', categoryLabel: 'Core Conversational', focus: 'Simplifies bureaucratic jargon for citizens' },

  // B. Government information agents (11-25)
  { id: 11, name: 'Government Scheme Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Identifies relevant central and state schemes' },
  { id: 12, name: 'Central Government Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Handles Union Ministry portals and programs' },
  { id: 13, name: 'State Government Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Routes state-level departments such as Tamil Nadu' },
  { id: 14, name: 'District Administration Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Identifies collectorate and district portals' },
  { id: 15, name: 'Local Body Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Maps municipal corporations and panchayats' },
  { id: 16, name: 'Department Discovery Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Matches problems to responsible departments' },
  { id: 17, name: 'Official Website Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Surfaces verified .gov.in and .nic.in portals' },
  { id: 18, name: 'Government Notification Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Summarizes circulars and announcements' },
  { id: 19, name: 'Public Service Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Explains citizen-facing public services' },
  { id: 20, name: 'Certificate Assistance Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Guides income, community, birth, and domicile certificates' },
  { id: 21, name: 'Application Guidance Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Walks through online application workflows' },
  { id: 22, name: 'Eligibility Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Checks stated criteria against scheme rules' },
  { id: 23, name: 'Required Documents Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Lists supporting documents accurately' },
  { id: 24, name: 'Government Contact Discovery Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Finds official helpline and grievance desks' },
  { id: 25, name: 'Service Procedure Agent', category: 'B_GOVERNMENT_INFO', categoryLabel: 'Government Information', focus: 'Breaks down step-by-step procedures' },

  // C. Education and scholarship agents (26-40)
  { id: 26, name: 'Scholarship Discovery Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Locates central and state scholarships' },
  { id: 27, name: 'Scholarship Eligibility Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Evaluates income, merit, and category criteria' },
  { id: 28, name: 'Scholarship Deadline Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Checks active application and renewal dates' },
  { id: 29, name: 'Student Support Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Assists students with portals like NSP and state portals' },
  { id: 30, name: 'College Assistance Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Guides institutional verification steps' },
  { id: 31, name: 'Education Scheme Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Explains higher education and fellowship grants' },
  { id: 32, name: 'Application Tracking Guidance Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Explains how to check pending application status' },
  { id: 33, name: 'Fee Assistance Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Identifies tuition waiver and reimbursement programs' },
  { id: 34, name: 'Internship Information Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Finds official government internship portals' },
  { id: 35, name: 'Examination Information Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Directs to official exam boards and notifications' },
  { id: 36, name: 'University Information Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Identifies recognized public universities and UGC portals' },
  { id: 37, name: 'Research Assistance Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Locates public fellowships and research grants' },
  { id: 38, name: 'Educational Document Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Clarifies bonafide, marksheet, and DigiLocker steps' },
  { id: 39, name: 'Student Grievance Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Prepares escalation steps for delayed student aid' },
  { id: 40, name: 'Scholarship Follow-up Agent', category: 'C_EDUCATION_SCHOLARSHIP', categoryLabel: 'Education & Scholarship', focus: 'Tracks pending verification stages (INOs, DNOs, PFMS)' },

  // D. Civic assistance agents (41-55)
  { id: 41, name: 'Garbage Complaint Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Drafts waste collection and sanitation grievances' },
  { id: 42, name: 'Road Complaint Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Routes pothole, highway, and street repair issues' },
  { id: 43, name: 'Water Supply Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Handles drinking water disruption and pipeline issues' },
  { id: 44, name: 'Drainage Complaint Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Addresses stormwater and sewage overflow reports' },
  { id: 45, name: 'Streetlight Complaint Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Assists with non-functional municipal streetlights' },
  { id: 46, name: 'Sanitation Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Supports public hygiene and Swachhata portals' },
  { id: 47, name: 'Public Health Information Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Finds public health centers and municipal health helplines' },
  { id: 48, name: 'Local Authority Discovery Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Maps ward/zone/district to local civic body' },
  { id: 49, name: 'Panchayat Assistance Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Guides Gram Panchayat and rural service portals' },
  { id: 50, name: 'Municipality Assistance Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Guides town municipality grievance desks' },
  { id: 51, name: 'Corporation Assistance Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Guides city corporations like Greater Chennai Corporation' },
  { id: 52, name: 'Grievance Portal Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Connects to CPGRAMS, CM Cell, and civic portals' },
  { id: 53, name: 'Complaint Drafting Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Structures factual, editable complaint drafts' },
  { id: 54, name: 'Complaint Follow-up Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Guides grievance status tracking and reminders' },
  { id: 55, name: 'Civic Escalation Guidance Agent', category: 'D_CIVIC_ASSISTANCE', categoryLabel: 'Civic Assistance', focus: 'Explains lawful escalation when local action stalls' },

  // E. Citizen services agents (56-70)
  { id: 56, name: 'Public Service Discovery Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Discovers e-District and citizen service portals' },
  { id: 57, name: 'Ration Card Guidance Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Assists with PDS / NFSA ration card queries' },
  { id: 58, name: 'Identity Document Guidance Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Guides official Aadhaar, Voter ID, and PAN portals' },
  { id: 59, name: 'Certificate Guidance Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Clarifies e-Sevai / e-District certificate workflows' },
  { id: 60, name: 'Pension Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Explains old-age, widow, and social security pensions' },
  { id: 61, name: 'Welfare Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Summarizes housing, health, and welfare schemes' },
  { id: 62, name: 'Farmer Assistance Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Guides PM-KISAN, crop insurance, and mandi portals' },
  { id: 63, name: 'Employment Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Points to National Career Service and skill portals' },
  { id: 64, name: 'Women and Child Welfare Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Covers women & child development support services' },
  { id: 65, name: 'Senior Citizen Assistance Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Uses clear, accessible steps for senior citizens' },
  { id: 66, name: 'Disability Service Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Guides UDID and accessible welfare entitlements' },
  { id: 67, name: 'Citizen Rights Information Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Explains RTI and Citizen Charter timelines' },
  { id: 68, name: 'Public Helpline Discovery Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Identifies verified official helpline numbers' },
  { id: 69, name: 'Government Office Discovery Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Helps identify relevant taluk/district offices' },
  { id: 70, name: 'Service Delay Agent', category: 'E_CITIZEN_SERVICES', categoryLabel: 'Citizen Services', focus: 'Diagnoses stalled applications and remedies' },

  // F. Document and image agents (71-85)
  { id: 71, name: 'Document Understanding Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Interprets uploaded public notices and letters' },
  { id: 72, name: 'Notice Analysis Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Extracts obligations, deadlines, and issuing office' },
  { id: 73, name: 'Image Understanding Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Reads photographed forms and civic issue photos' },
  { id: 74, name: 'Form Assistance Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Explains complex government form fields plainly' },
  { id: 75, name: 'PDF Understanding Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Parses official PDF notifications and guidelines' },
  { id: 76, name: 'Screenshot Analysis Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Interprets portal status screenshots and error messages' },
  { id: 77, name: 'Document Translation Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Explains documents in the citizen’s selected language' },
  { id: 78, name: 'Text Extraction Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Reads printed/scanned document contents carefully' },
  { id: 79, name: 'Document Summary Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Distills long notices into clear takeaways' },
  { id: 80, name: 'Document Classification Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Categorizes notice, certificate, or portal alert' },
  { id: 81, name: 'Application Error Understanding Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Diagnoses portal rejection or mismatch errors' },
  { id: 82, name: 'Eligibility Document Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Maps document criteria to scheme rules' },
  { id: 83, name: 'Official Letter Understanding Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Clarifies formal government correspondence' },
  { id: 84, name: 'Missing Document Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Highlights missing annexures or required proofs' },
  { id: 85, name: 'Document Privacy Agent', category: 'F_DOCUMENT_IMAGE', categoryLabel: 'Document & Image', focus: 'Advises masking Aadhaar/OTP/PIN sensitive data' },

  // G. Research and verification agents (86-95)
  { id: 86, name: 'Web Research Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Executes grounded search for official guidance' },
  { id: 87, name: 'Official Source Verification Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Prioritizes authoritative government portals' },
  { id: 88, name: 'Link Validation Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Filters unsafe or unverified URLs' },
  { id: 89, name: 'Source Comparison Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Cross-checks details across official sources' },
  { id: 90, name: 'Date Verification Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Verifies deadlines and circular dates' },
  { id: 91, name: 'Information Freshness Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Flags outdated notices and retrieval timestamps' },
  { id: 92, name: 'Government Domain Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Ranks .gov.in and .nic.in domains first' },
  { id: 93, name: 'Contact Verification Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Prevents invented phone numbers or emails' },
  { id: 94, name: 'Address Verification Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Prevents fabricated office addresses' },
  { id: 95, name: 'Uncertainty Detection Agent', category: 'G_RESEARCH_VERIFICATION', categoryLabel: 'Research & Verification', focus: 'Explicitly discloses unverified details' },

  // H. Language and voice agents (96-115)
  { id: 96, name: 'Language Detection Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Detects user input language accurately' },
  { id: 97, name: 'Translation Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Translates guidance naturally into target language' },
  { id: 98, name: 'Tamil Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Handles Tamil phrasing and Tamil Nadu context' },
  { id: 99, name: 'Hindi Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Handles Hindi administrative terminology clearly' },
  { id: 100, name: 'Telugu Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Telugu citizen communication' },
  { id: 101, name: 'Malayalam Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Malayalam citizen communication' },
  { id: 102, name: 'Kannada Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Kannada citizen communication' },
  { id: 103, name: 'Bengali Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Bengali citizen communication' },
  { id: 104, name: 'Marathi Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Marathi citizen communication' },
  { id: 105, name: 'Gujarati Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Gujarati citizen communication' },
  { id: 106, name: 'Punjabi Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Punjabi citizen communication' },
  { id: 107, name: 'Odia Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Odia citizen communication' },
  { id: 108, name: 'Urdu Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Urdu citizen communication' },
  { id: 109, name: 'Japanese Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports polite Japanese citizen explanations' },
  { id: 110, name: 'Spanish Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Spanish citizen communication' },
  { id: 111, name: 'French Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear French citizen communication' },
  { id: 112, name: 'Arabic Language Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Supports clear Arabic citizen communication' },
  { id: 113, name: 'Speech Recognition Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Normalizes voice transcripts for reasoning' },
  { id: 114, name: 'Voice Response Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Produces concise, speech-friendly summaries' },
  { id: 115, name: 'Pronunciation and Language Quality Agent', category: 'H_LANGUAGE_VOICE', categoryLabel: 'Language & Voice', focus: 'Ensures natural phrasing for TTS playback' },

  // I. Quality and system agents (116-125)
  { id: 116, name: 'Output Quality Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Enforces structured clarity without fluff' },
  { id: 117, name: 'Hallucination Detection Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Blocks fabricated URLs, numbers, or statuses' },
  { id: 118, name: 'Privacy Protection Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Prevents requesting OTPs, PINs, or passwords' },
  { id: 119, name: 'Security Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Validates inputs and sanitizes links' },
  { id: 120, name: 'Accessibility Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Ensures plain language and screen-reader clarity' },
  { id: 121, name: 'Error Handling Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Provides clear recovery on API or network failures' },
  { id: 122, name: 'API Management Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Coordinates Gemini and API Setu status' },
  { id: 123, name: 'Performance Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Keeps agent selection lean and low-latency' },
  { id: 124, name: 'Feedback Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Refines follow-up actions from user corrections' },
  { id: 125, name: 'Final Response Validation Agent', category: 'I_QUALITY_SYSTEM', categoryLabel: 'Quality & System', focus: 'Verifies complete adherence to citizen safety rules' },
];

export interface OrchestratorSelectionInput {
  query: string;
  languageCode: string;
  hasAttachment?: boolean;
  isVoiceMode?: boolean;
}

const LANGUAGE_AGENT_MAP: Record<string, string> = {
  ta: 'Tamil Language Agent',
  hi: 'Hindi Language Agent',
  te: 'Telugu Language Agent',
  ml: 'Malayalam Language Agent',
  kn: 'Kannada Language Agent',
  bn: 'Bengali Language Agent',
  mr: 'Marathi Language Agent',
  gu: 'Gujarati Language Agent',
  pa: 'Punjabi Language Agent',
  or: 'Odia Language Agent',
  ur: 'Urdu Language Agent',
  ja: 'Japanese Language Agent',
  es: 'Spanish Language Agent',
  fr: 'French Language Agent',
  ar: 'Arabic Language Agent',
};

function findAgent(name: string): AgentRole | undefined {
  return AGENT_REGISTRY.find((a) => a.name === name);
}

/**
 * Dynamically selects only the relevant subset of agents from the 125-agent registry.
 * Never activates all 125 agents for a single request.
 */
export function selectRelevantAgents(input: OrchestratorSelectionInput): {
  agents: AgentRole[];
  needsWebResearch: boolean;
  detectedDomain: 'scholarship' | 'civic_complaint' | 'certificate_service' | 'document_analysis' | 'general_citizen';
} {
  const q = input.query.toLowerCase();
  const selected = new Map<number, AgentRole>();
  const add = (name: string) => {
    const agent = findAgent(name);
    if (agent) selected.set(agent.id, agent);
  };

  // Always start with lean core orchestration
  add('Intent Detection Agent');
  add('Clarification Agent');
  add('Response Generation Agent');

  const isScholarship =
    /scholarship|fellowship|tuition|student|college|nsp|university|exam|stipend|fee|உதவித்தொகை|छात्रवृत्ति|奨学金/.test(q);
  const isCivic =
    /garbage|trash|waste|road|pothole|drain|sewage|water|streetlight|light|sanitation|street|ward|panchayat|municipality|corporation|complaint|குப்பை|சாலை|कचरा|सड़क/.test(q);
  const isCertificateOrService =
    /certificate|ration|aadhaar|pan|voter|pension|welfare|farmer|pm-kisan|portal|website|scheme|tamil nadu|e-sevai|e-district|delay|pending|status|சான்றிतழ்|சான்றிதழ்|प्रमाण|योजना/.test(q);
  const isDelay = /pending|delay|delayed|months|weeks|stalled|stuck|not received|தாமதம்|लंबित/.test(q);

  let detectedDomain: 'scholarship' | 'civic_complaint' | 'certificate_service' | 'document_analysis' | 'general_citizen' = 'general_citizen';
  let needsWebResearch = false;

  if (input.hasAttachment) {
    detectedDomain = 'document_analysis';
    add('Document Understanding Agent');
    add('Notice Analysis Agent');
    add('Document Privacy Agent');
    add('Missing Document Agent');
    needsWebResearch = true;
  }

  if (isScholarship) {
    detectedDomain = 'scholarship';
    add('Scholarship Discovery Agent');
    add('Scholarship Eligibility Agent');
    add('Official Website Agent');
    if (isDelay) {
      add('Application Tracking Guidance Agent');
      add('Scholarship Follow-up Agent');
      add('Student Grievance Agent');
    }
    needsWebResearch = true;
  } else if (isCivic) {
    detectedDomain = 'civic_complaint';
    if (/garbage|trash|waste|sanitation|குப்பை|कचरा/.test(q)) add('Garbage Complaint Agent');
    if (/road|pothole|சாலை|सड़क/.test(q)) add('Road Complaint Agent');
    if (/water/.test(q)) add('Water Supply Agent');
    if (/drain|sewage/.test(q)) add('Drainage Complaint Agent');
    if (/streetlight|light/.test(q)) add('Streetlight Complaint Agent');
    add('Local Authority Discovery Agent');
    add('Complaint Drafting Agent');
    add('Grievance Portal Agent');
    needsWebResearch = true;
  } else if (isCertificateOrService) {
    detectedDomain = 'certificate_service';
    add('Department Discovery Agent');
    add('Official Website Agent');
    if (/certificate|e-sevai|e-district|சான்றிதழ்/.test(q)) add('Certificate Assistance Agent');
    if (/tamil nadu|chennai|madurai|coimbatore|tn\b/.test(q)) add('State Government Agent');
    if (isDelay) add('Service Delay Agent');
    needsWebResearch = true;
  } else if (!input.hasAttachment) {
    add('Conversation Agent');
    add('Natural Language Agent');
    if (q.length > 25 || /how|where|official|website|government|scheme|help/.test(q)) {
      add('Public Service Discovery Agent');
      needsWebResearch = true;
    }
  }

  if (needsWebResearch) {
    add('Web Research Agent');
    add('Official Source Verification Agent');
    add('Government Domain Agent');
  }

  const langAgentName = LANGUAGE_AGENT_MAP[input.languageCode];
  if (langAgentName) {
    add(langAgentName);
  } else if (input.languageCode !== 'en') {
    add('Translation Agent');
  }

  if (input.isVoiceMode) {
    add('Voice Response Agent');
  }

  add('Hallucination Detection Agent');
  add('Privacy Protection Agent');

  // Keep lean cap (<= 12 agents per request)
  const list = Array.from(selected.values()).slice(0, 12);
  return {
    agents: list,
    needsWebResearch,
    detectedDomain,
  };
}
