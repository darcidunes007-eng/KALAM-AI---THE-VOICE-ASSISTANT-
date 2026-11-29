import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageOption } from '../core/languages';

interface LanguageSelectionProps {
  selectedCode: string;
  onSelect: (code: string) => void;
  onContinue: () => void;
  title?: string;
}

export function LanguageSelection({
  selectedCode,
  onSelect,
  onContinue,
  title = 'Choose Your Language',
}: LanguageSelectionProps) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'indian' | 'international'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SUPPORTED_LANGUAGES.filter((lang) => {
      if (tab !== 'all' && lang.category !== tab) return false;
      if (!q) return true;
      return (
        lang.englishName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q)
      );
    });
  }, [search, tab]);

  const activeLang: LanguageOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedCode) ?? SUPPORTED_LANGUAGES[0];

  return (
    <div className="relative z-10 mx-auto min-h-screen max-w-6xl px-6 py-12">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#E8C975]">
            Multilingual Citizen Access
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[#F5F0E6] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#A7A298] sm:text-base">
            Communicate naturally in the language you feel comfortable with.
          </p>
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975] whitespace-nowrap shrink-0"
        >
          Continue in {activeLang.englishName}
        </button>
      </div>

      {/* Filter bar */}
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D0E12] p-1">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'all' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298] hover:text-[#F5F0E6]'
            }`}
          >
            All Languages (25)
          </button>
          <button
            type="button"
            onClick={() => setTab('indian')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'indian' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298] hover:text-[#F5F0E6]'
            }`}
          >
            Indian (15)
          </button>
          <button
            type="button"
            onClick={() => setTab('international')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'international' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298] hover:text-[#F5F0E6]'
            }`}
          >
            International (10)
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8C867A]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search languages"
            placeholder="Search language or region..."
            className="w-full rounded-lg border border-white/15 bg-[#0D0E12] py-2 pl-9 pr-3 text-sm text-[#F5F0E6] placeholder:text-[#6B675E] focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* Language Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((lang) => {
          const isSelected = lang.code === selectedCode;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => onSelect(lang.code)}
              aria-pressed={isSelected}
              className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                isSelected
                  ? 'border-[#E8C975] bg-[#16130B] shadow-[0_0_24px_rgba(212,175,55,0.16)]'
                  : 'border-white/10 bg-[#0D0E12]/80 hover:border-[#D4AF37]/45 hover:bg-[#12131A]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xl font-semibold text-[#F5F0E6]">{lang.nativeName}</p>
                    <p className="mt-0.5 text-xs text-[#A7A298]">
                      {lang.englishName} · {lang.region}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D4AF37] text-[#060608]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm text-[#D8D3C8]" dir={lang.rtl ? 'rtl' : 'ltr'}>
                  {lang.scriptPreview}
                </p>
              </div>

              <div className="mt-4 border-t border-white/8 pt-3 text-[11px] text-[#8E897E]">
                {lang.capabilities.browserSpeechFallbackNote}
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-[#0D0E12] p-8 text-center text-sm text-[#A7A298]">
          No language matched "{search}". Clear your filter to see all 25 languages.
        </div>
      )}
    </div>
  );
}
