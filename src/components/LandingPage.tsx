import { useState } from 'react';
import { ArrowRight, Compass, Globe, Mic, ShieldCheck } from 'lucide-react';
import { BotanicalFlower3D } from './BotanicalFlower3D';
import { IndianFlag } from './IndianFlag';
import { LegalModal, type LegalDocType } from './LegalModal';

interface LandingPageProps {
  onGetStarted: () => void;
  reducedMotion?: boolean;
}

export function LandingPage({ onGetStarted, reducedMotion = false }: LandingPageProps) {
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  return (
    <div className="relative z-10 min-h-screen text-[#F5F0E6]">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/15 bg-[#060608]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-wide text-[#F2D785] whitespace-nowrap shrink-0"
          >
            KALAM AI
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 text-sm text-[#C7C1B5] md:flex">
            <a href="#purpose" className="transition-colors hover:text-[#F2D785] whitespace-nowrap shrink-0">
              Purpose
            </a>
            <a href="#voice" className="transition-colors hover:text-[#F2D785] whitespace-nowrap shrink-0">
              Voice
            </a>
            <a href="#languages" className="transition-colors hover:text-[#F2D785] whitespace-nowrap shrink-0">
              Languages
            </a>
            <a href="#identity" className="transition-colors hover:text-[#F2D785] whitespace-nowrap shrink-0">
              Identity
            </a>
          </nav>

          <button
            type="button"
            onClick={onGetStarted}
            className="rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975] whitespace-nowrap shrink-0"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top">
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 md:grid-cols-12 md:py-24">
          <div className="md:col-span-7">
            <p className="text-xs font-medium tracking-[0.18em] text-[#E8C975]">
              Independent Citizen-Assistance Platform
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.12] tracking-tight text-[#F8F4EC] sm:text-5xl lg:text-6xl">
              Government Services, Made Simpler.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#C7C1B5] sm:text-lg">
              An intelligent companion that helps you understand public services, discover opportunities, and find the right information in your language.
            </p>
            <p className="mt-3 text-sm italic text-[#D4AF37]">
              Technology That Understands People. Intelligence That Helps Everyone.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975] whitespace-nowrap shrink-0"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#purpose"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/35 bg-[#0D0E12]/70 px-6 py-3 text-sm font-medium text-[#F2D785] transition-colors hover:border-[#E8C975] hover:bg-[#14151C] whitespace-nowrap shrink-0"
              >
                Explore KALAM AI
              </a>
            </div>
          </div>

          <div className="flex items-center justify-center md:col-span-5">
            <BotanicalFlower3D reducedMotion={reducedMotion} size="lg" />
          </div>
        </section>

        {/* Core Purpose & Capabilities */}
        <section id="purpose" className="border-t border-[#D4AF37]/15 bg-[#0A0B0F]/70 py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold text-[#F5F0E6] sm:text-4xl">
                Built for Every Citizen
              </h2>
              <p className="mt-3 text-base text-[#A7A298]">
                Designed for students, senior citizens, rural communities, first-time internet users, and anyone seeking clear, verified public information.
              </p>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              <article className="kalam-glass-subtle rounded-2xl p-6">
                <Compass className="h-5 w-5 text-[#E8C975]" />
                <h3 className="mt-4 text-lg font-semibold text-[#F5F0E6]">
                  01. Intelligent Clarification
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A7A298]">
                  Instead of guessing, KALAM AI asks only the missing details needed—such as your state, scheme name, or street location—before guiding you.
                </p>
              </article>

              <article id="voice" className="kalam-glass-subtle rounded-2xl p-6">
                <Mic className="h-5 w-5 text-[#E8C975]" />
                <h3 className="mt-4 text-lg font-semibold text-[#F5F0E6]">
                  02. Voice-First Dialogue
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A7A298]">
                  Speak naturally and hear automatic spoken guidance in your preferred language, with instant pause, replay, and interruption support.
                </p>
              </article>

              <article id="languages" className="kalam-glass-subtle rounded-2xl p-6">
                <Globe className="h-5 w-5 text-[#E8C975]" />
                <h3 className="mt-4 text-lg font-semibold text-[#F5F0E6]">
                  03. 25 Languages
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A7A298]">
                  Supports 15 Indian languages—including Tamil, Hindi, Telugu, Malayalam, Bengali, and Marathi—alongside 10 global languages.
                </p>
              </article>

              <article className="kalam-glass-subtle rounded-2xl p-6">
                <ShieldCheck className="h-5 w-5 text-[#E8C975]" />
                <h3 className="mt-4 text-lg font-semibold text-[#F5F0E6]">
                  04. Official Portal Discovery
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A7A298]">
                  Prioritizes verified .gov.in and .nic.in portals, drafts editable civic complaints, and explains uploaded notices in plain language.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Indian Identity Section */}
        <section id="identity" className="border-t border-[#D4AF37]/15 py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 md:grid-cols-12">
            <div className="flex justify-center md:col-span-5">
              <div className="kalam-glass rounded-2xl p-6">
                <IndianFlag className="h-auto w-64 rounded-sm shadow-lg sm:w-72" />
              </div>
            </div>

            <div className="md:col-span-7">
              <h2 className="text-3xl font-semibold text-[#F5F0E6] sm:text-4xl">
                Accessible Citizen Awareness
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#C7C1B5]">
                KALAM AI supports public literacy, transparent navigation of civic sanitation and infrastructure portals, and equitable access to scholarships and public services across India.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#A7A298]">
                Transparency commitment: KALAM AI is an independent citizen-assistance software platform. It does not fabricate government seals or endorsements, and it is not affiliated with the Government of India or any State Government.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Legal Footer */}
      <footer className="border-t border-[#D4AF37]/15 bg-[#050507] py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-[#A7A298]">
            © 2026 KALAM AI. All rights reserved. KALAM AI is an independent citizen-assistance platform and is not an official government application.
          </p>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#C7C1B5]">
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-[#F2D785]">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-[#F2D785]">
              Terms of Use
            </button>
            <button type="button" onClick={() => setLegalDoc('accessibility')} className="hover:text-[#F2D785]">
              Accessibility
            </button>
            <button type="button" onClick={() => setLegalDoc('contact')} className="hover:text-[#F2D785]">
              Contact
            </button>
            <button type="button" onClick={() => setLegalDoc('about')} className="hover:text-[#F2D785]">
              About KALAM AI
            </button>
          </div>
        </div>
      </footer>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
