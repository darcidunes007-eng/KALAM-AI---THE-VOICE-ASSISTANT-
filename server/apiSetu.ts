export type IntegrationState =
  | 'implemented_and_configured'
  | 'implemented_needs_credentials'
  | 'public_portal_guidance';

export interface ApiSetuIntegrationItem {
  id: string;
  name: string;
  category: string;
  providerPortal: string;
  documentationUrl: string;
  status: IntegrationState;
  statusLabel: string;
  description: string;
  configurationNote: string;
}

export interface VerifiedPortalDirectoryItem {
  title: string;
  department: string;
  region: 'India' | 'Tamil Nadu';
  category: 'Schemes' | 'Scholarships' | 'Grievance' | 'Certificates' | 'Citizen Services';
  description: string;
  domain: string;
  url: string;
}

export function isApiSetuConfigured(): boolean {
  const clientId = process.env.API_SETU_CLIENT_ID?.trim();
  const apiKey = process.env.API_SETU_API_KEY?.trim();
  return Boolean(clientId && apiKey);
}

export function getApiSetuCatalog(): {
  configured: boolean;
  platformUrl: string;
  summary: string;
  integrations: ApiSetuIntegrationItem[];
} {
  const configured = isApiSetuConfigured();
  return {
    configured,
    platformUrl: 'https://apisetu.gov.in/',
    summary: configured
      ? 'API Setu partner credentials are configured on the server.'
      : 'API Setu interfaces are structured and ready; live partner API calls require registration, approval, and API_SETU_CLIENT_ID / API_SETU_API_KEY credentials from API Setu.',
    integrations: [
      {
        id: 'apisetu-digilocker',
        name: 'DigiLocker & Citizen Certificate Verification',
        category: 'Citizen Services & Certificates',
        providerPortal: 'API Setu / NeGD',
        documentationUrl: 'https://apisetu.gov.in/',
        status: configured ? 'implemented_and_configured' : 'implemented_needs_credentials',
        statusLabel: configured ? 'Configured' : 'Requires Partner Credentials',
        description: 'Supports standardized retrieval of citizen certificates (income, caste, academic records) when authorized by the citizen via DigiLocker consent.',
        configurationNote: 'Requires approved API Setu partner onboarding and OAuth consent scope.',
      },
      {
        id: 'apisetu-education',
        name: 'Academic & Scholarship Document Standards',
        category: 'Education & Scholarships',
        providerPortal: 'API Setu Directory',
        documentationUrl: 'https://apisetu.gov.in/',
        status: configured ? 'implemented_and_configured' : 'implemented_needs_credentials',
        statusLabel: configured ? 'Configured' : 'Requires Partner Credentials',
        description: 'Provides standardized schemas for board marksheets and university credentials used in scholarship verification.',
        configurationNote: 'Does not replace direct National Scholarship Portal login; requires institutional approval.',
      },
      {
        id: 'portal-grievance',
        name: 'Public Grievance & Civic Routing Guidance',
        category: 'Grievance Assistance',
        providerPortal: 'CPGRAMS & State Portals',
        documentationUrl: 'https://pgportal.gov.in/',
        status: 'public_portal_guidance',
        statusLabel: 'Verified Portal Guidance Active',
        description: 'API Setu does not expose a universal open endpoint for direct civic complaint submission across all local bodies; KALAM AI prepares editable drafts and links to official portals.',
        configurationNote: 'Zero credentials needed for portal discovery and complaint drafting.',
      },
      {
        id: 'portal-schemes',
        name: 'Government Schemes & Service Discovery',
        category: 'Government Departments',
        providerPortal: 'myScheme / National Portal of India',
        documentationUrl: 'https://www.myscheme.gov.in/',
        status: 'public_portal_guidance',
        statusLabel: 'Verified Portal Guidance Active',
        description: 'Grounded web research directs citizens to official .gov.in and .nic.in portals without inventing endpoints.',
        configurationNote: 'Powered by Gemini Google Search grounding.',
      },
    ],
  };
}

export const VERIFIED_PORTAL_DIRECTORY: VerifiedPortalDirectoryItem[] = [
  {
    title: 'National Portal of India',
    department: 'Government of India (NIC)',
    region: 'India',
    category: 'Citizen Services',
    description: 'Single-window access to information and services provided by Indian government entities.',
    domain: 'india.gov.in',
    url: 'https://www.india.gov.in/',
  },
  {
    title: 'National Scholarship Portal (NSP)',
    department: 'Ministry of Electronics & IT / Education',
    region: 'India',
    category: 'Scholarships',
    description: 'Centralized portal for central, UGC/AICTE, and state-linked student scholarship applications and tracking.',
    domain: 'scholarships.gov.in',
    url: 'https://scholarships.gov.in/',
  },
  {
    title: 'myScheme — Government Schemes Finder',
    department: 'Digital India / MeitY',
    region: 'India',
    category: 'Schemes',
    description: 'Official national platform to discover eligible central and state government welfare schemes.',
    domain: 'myscheme.gov.in',
    url: 'https://www.myscheme.gov.in/',
  },
  {
    title: 'CPGRAMS — Public Grievance Portal',
    department: 'Dept. of Administrative Reforms & Public Grievances',
    region: 'India',
    category: 'Grievance',
    description: 'Official portal to lodge and track grievances related to central government ministries and departments.',
    domain: 'pgportal.gov.in',
    url: 'https://pgportal.gov.in/',
  },
  {
    title: 'Tamil Nadu e-Sevai / e-District Portal',
    department: 'Tamil Nadu e-Governance Agency (TNeGA)',
    region: 'Tamil Nadu',
    category: 'Certificates',
    description: 'Official Tamil Nadu portal for community, nativity, income, and revenue certificates.',
    domain: 'tnedistrict.tn.gov.in',
    url: 'https://tnedistrict.tn.gov.in/',
  },
  {
    title: 'Tamil Nadu Mudhalvarin Mugavari (CM Helpline)',
    department: 'Government of Tamil Nadu',
    region: 'Tamil Nadu',
    category: 'Grievance',
    description: 'Unified public grievance redressal portal for Tamil Nadu state departments and district administrations.',
    domain: 'cmhelpline.tnega.org',
    url: 'https://cmhelpline.tnega.org/',
  },
  {
    title: 'Swachh Bharat Mission — Urban & Grameen',
    department: 'Ministry of Housing & Urban Affairs / Jal Shakti',
    region: 'India',
    category: 'Grievance',
    description: 'Official sanitation and municipal cleanliness portal and citizen awareness resources.',
    domain: 'swachhbharatmission.ddws.gov.in',
    url: 'https://swachhbharatmission.ddws.gov.in/',
  },
  {
    title: 'API Setu — Open Government APIs',
    department: 'National e-Governance Division (NeGD)',
    region: 'India',
    category: 'Citizen Services',
    description: 'Official Government of India platform for standardized citizen document and service APIs.',
    domain: 'apisetu.gov.in',
    url: 'https://apisetu.gov.in/',
  },
];
