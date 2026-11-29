import { X } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'accessibility' | 'contact' | 'about' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

const LEGAL_CONTENT: Record<
  Exclude<LegalDocType, null>,
  { title: string; subtitle: string; paragraphs: string[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Citizen data protection and session privacy',
    paragraphs: [
      'KALAM AI stores your profile preferences, conversation threads, and saved complaint/problem drafts privately under your authenticated account.',
      'Voice audio is processed only when you explicitly activate the microphone. We do not record audio in the background.',
      'Never upload or share passwords, banking PINs, OTPs, or sensitive identity credentials. You can delete individual conversations or drafts at any time.',
    ],
  },
  terms: {
    title: 'Terms of Use',
    subtitle: 'Independent citizen-assistance notice',
    paragraphs: [
      'KALAM AI is an independent citizen-assistance platform and is NOT an official Government of India or State Government application.',
      'Guidance, structured drafts, and portal links are provided to help citizens understand public procedures. Always verify final eligibility, deadlines, and submissions directly on official .gov.in or .nic.in portals.',
      'KALAM AI never submits complaints or applications automatically on your behalf without your direct action on the official portal.',
    ],
  },
  accessibility: {
    title: 'Accessibility Statement',
    subtitle: 'Designed for inclusive citizen access',
    paragraphs: [
      'KALAM AI supports keyboard navigation, visible gold focus indicators, screen-reader aria-live updates, high-contrast typography, and reduced-motion mode.',
      'Voice-first input and automatic speech playback allow citizens who prefer speaking over typing to interact naturally across 25 supported languages.',
      'Particle density automatically adapts on lower-powered devices and can be reduced at any time in Profile & Accessibility Settings.',
    ],
  },
  contact: {
    title: 'Contact & Support',
    subtitle: 'Feedback and platform inquiries',
    paragraphs: [
      'For questions about KALAM AI, accessibility feedback, or language improvements, please reach out through the Help & About section inside your workspace or review our official documentation.',
      'For urgent government grievances, please use the official CPGRAMS portal (pgportal.gov.in) or your state helpline portal.',
    ],
  },
  about: {
    title: 'About KALAM AI',
    subtitle: 'Technology That Understands People. Intelligence That Helps Everyone.',
    paragraphs: [
      'KALAM AI helps students, senior citizens, rural communities, and everyday citizens navigate government schemes, scholarships, certificates, and civic grievance procedures.',
      'Powered by a modular 125-role multi-agent orchestrator, grounded web research, and voice-first multilingual dialogue, KALAM AI asks only necessary clarifying questions and highlights verified official portals.',
    ],
  },
};

export function LegalModal({ docType, onClose }: LegalModalProps) {
  if (!docType) return null;
  const content = LEGAL_CONTENT[docType];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="kalam-glass w-full max-w-xl rounded-2xl p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/20 pb-4">
          <div>
            <h2 id="legal-modal-title" className="text-2xl font-semibold text-[#F5F0E6]">
              {content.title}
            </h2>
            <p className="mt-1 text-xs text-[#E8C975]">{content.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${content.title}`}
            className="rounded-lg border border-[#D4AF37]/25 p-2 text-[#A7A298] transition-colors hover:border-[#E8C975] hover:text-[#F5F0E6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#D8D3C8]">
          {content.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
