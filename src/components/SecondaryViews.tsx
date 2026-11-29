import { useMemo, useState } from 'react';
import { FileText, LogOut, MessageSquare, Search, Trash2 } from 'lucide-react';
import { AGENT_REGISTRY } from '../core/agentRegistry';
import { getLanguageByCode } from '../core/languages';
import type { ConversationRecord, SavedDraftRecord, UserProfileRecord } from '../services/firebase';
import type { SessionAttachmentItem } from './VoiceAssistantView';
import { LegalModal, type LegalDocType } from './LegalModal';

export function ConversationHistoryView({
  conversations,
  drafts,
  isAuthenticated,
  onSelectConversation,
  onDeleteConversation,
  onDeleteDraft,
}: {
  conversations: ConversationRecord[];
  drafts: SavedDraftRecord[];
  isAuthenticated: boolean;
  onSelectConversation: (convId: string) => void;
  onDeleteConversation: (convId: string) => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="text-3xl font-semibold text-[#F5F0E6]">Conversation History & Saved Drafts</h1>
        <p className="mt-1 text-sm text-[#A7A298]">
          Private to your authenticated account. Delete any conversation or draft at any time.
        </p>
      </div>

      {!isAuthenticated ? (
        <div className="kalam-glass rounded-2xl p-6 text-sm text-[#C7C1B5]">
          Sign in with your account to store and revisit private citizen conversations across sessions.
        </div>
      ) : (
        <>
          <section>
            <h2 className="text-lg font-semibold text-[#F2D785]">Saved Conversations</h2>
            {conversations.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#0D0E12] p-6 text-sm text-[#A7A298]">
                No saved conversations yet. Ask a question in the Voice Assistant to start one.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="kalam-glass-subtle flex flex-col justify-between gap-4 rounded-xl p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F5F0E6]">{conv.title}</p>
                      <p className="mt-0.5 text-xs text-[#A7A298]">
                        {getLanguageByCode(conv.languageCode).englishName} ·{' '}
                        <span className="tabular-nums">{conv.messageCount} messages</span> ·{' '}
                        <span className="font-mono-tabular">
                          {new Date(conv.updatedAtMs).toLocaleDateString()}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectConversation(conv.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-[#060608] hover:bg-[#E8C975]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteConversation(conv.id)}
                        aria-label={`Delete conversation ${conv.title}`}
                        className="rounded-lg border border-white/15 p-2 text-[#A7A298] hover:border-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#F2D785]">Saved Problem & Complaint Drafts</h2>
            {drafts.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#0D0E12] p-6 text-sm text-[#A7A298]">
                No saved drafts yet. When KALAM AI prepares a Problem Card or Complaint Draft, click Save Draft to store it here.
              </div>
            ) : (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {drafts.map((d) => (
                  <div key={d.id} className="kalam-glass-subtle rounded-xl p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#E8C975]">
                          {d.draftType === 'complaint' ? 'Complaint Draft' : 'Problem Summary'} · {d.status}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-[#F5F0E6]">{d.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteDraft(d.id)}
                        aria-label={`Delete draft ${d.title}`}
                        className="rounded p-1.5 text-[#A7A298] hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#C7C1B5]">{d.summary}</p>
                    {d.location && <p className="mt-2 text-[11px] text-[#A7A298]">Location: {d.location}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function AttachmentsView({
  attachments,
  onGoToAssistant,
}: {
  attachments: SessionAttachmentItem[];
  onGoToAssistant: () => void;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="text-3xl font-semibold text-[#F5F0E6]">Session Attachments</h1>
          <p className="mt-1 text-sm text-[#A7A298]">
            Images and PDFs inspected during this session. Never upload passwords, OTPs, or PINs.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToAssistant}
          className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#060608] hover:bg-[#E8C975]"
        >
          Upload in Assistant
        </button>
      </div>

      {attachments.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0D0E12] p-8 text-center text-sm text-[#A7A298]">
          No documents or screenshots have been attached yet in this session.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {attachments.map((att) => (
            <div key={att.id} className="kalam-glass-subtle rounded-xl p-4">
              {att.previewUrl ? (
                <img
                  src={att.previewUrl}
                  alt={att.fileName}
                  className="h-36 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-36 items-center justify-center rounded-lg bg-[#14151C] text-[#E8C975]">
                  <FileText className="h-10 w-10" />
                </div>
              )}
              <p className="mt-3 truncate text-sm font-medium text-[#F5F0E6]">{att.fileName}</p>
              <p className="mt-0.5 text-xs text-[#A7A298]">
                {att.mimeType} · {(att.sizeBytes / 1024).toFixed(0)} KB · {att.uploadedAt}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileSettingsView({
  profile,
  languageCode,
  autoSpeak,
  reducedMotion,
  onToggleAutoSpeak,
  onToggleReducedMotion,
  onChangeLanguage,
  onSignOut,
  onSignInRequest,
}: {
  profile: UserProfileRecord | null;
  languageCode: string;
  autoSpeak: boolean;
  reducedMotion: boolean;
  onToggleAutoSpeak: (v: boolean) => void;
  onToggleReducedMotion: (v: boolean) => void;
  onChangeLanguage: () => void;
  onSignOut: () => Promise<void>;
  onSignInRequest: () => void;
}) {
  const lang = getLanguageByCode(languageCode);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="text-3xl font-semibold text-[#F5F0E6]">Profile & Accessibility</h1>
        <p className="mt-1 text-sm text-[#A7A298]">
          Manage your language, voice playback, and motion preferences.
        </p>
      </div>

      <div className="kalam-glass rounded-2xl p-6 space-y-5">
        {profile ? (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-lg font-semibold text-[#F5F0E6]">{profile.displayName}</p>
              <p className="text-sm text-[#A7A298]">{profile.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-2 rounded-lg border border-red-400/40 px-4 py-2 text-xs font-medium text-red-200 hover:bg-red-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <p className="text-sm text-[#C7C1B5]">You are currently browsing in preview mode.</p>
            <button
              type="button"
              onClick={onSignInRequest}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#060608] hover:bg-[#E8C975]"
            >
              Sign In
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#F5F0E6]">Preferred Language</p>
            <p className="text-xs text-[#A7A298]">
              Currently set to {lang.nativeName} ({lang.englishName})
            </p>
          </div>
          <button
            type="button"
            onClick={onChangeLanguage}
            className="rounded-lg border border-[#D4AF37]/40 px-3.5 py-1.5 text-xs font-medium text-[#F2D785] hover:bg-[#16130B]"
          >
            Change Language
          </button>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <p className="text-sm font-medium text-[#F5F0E6]">Automatic Voice Playback</p>
            <p className="text-xs text-[#A7A298]">
              Automatically speak AI responses aloud in your selected language.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => onToggleAutoSpeak(e.target.checked)}
            className="h-4 w-4 accent-[#D4AF37]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <p className="text-sm font-medium text-[#F5F0E6]">Reduced Motion & Lighter Particles</p>
            <p className="text-xs text-[#A7A298]">
              Lowers background starfield animation and particle density for comfort or battery savings.
            </p>
          </div>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => onToggleReducedMotion(e.target.checked)}
            className="h-4 w-4 accent-[#D4AF37]"
          />
        </label>
      </div>
    </div>
  );
}

export function HelpAboutView() {
  const [search, setSearch] = useState('');
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return AGENT_REGISTRY;
    return AGENT_REGISTRY.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.categoryLabel.toLowerCase().includes(q) ||
        a.focus.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="text-3xl font-semibold text-[#F5F0E6]">Help, Architecture & Legal</h1>
        <p className="mt-1 text-sm text-[#A7A298]">
          KALAM AI is an independent multilingual citizen-assistance platform and is not affiliated with the Government of India.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#E8C975]">
          <button type="button" onClick={() => setLegalDoc('privacy')} className="underline">
            Privacy Policy
          </button>
          <button type="button" onClick={() => setLegalDoc('terms')} className="underline">
            Terms of Use
          </button>
          <button type="button" onClick={() => setLegalDoc('accessibility')} className="underline">
            Accessibility
          </button>
          <button type="button" onClick={() => setLegalDoc('about')} className="underline">
            About KALAM AI
          </button>
        </div>
      </div>

      <section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-[#F5F0E6]">
              125-Role Dynamic Multi-Agent Registry ({filteredAgents.length})
            </h2>
            <p className="text-xs text-[#A7A298]">
              Only the relevant subset of agents is dynamically activated for each citizen request.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8C867A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter specialized agents"
              placeholder="Filter agent roles..."
              className="w-full rounded-lg border border-white/15 bg-[#0D0E12] py-2 pl-9 pr-3 text-xs text-[#F5F0E6]"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAgents.map((agent) => (
            <div key={agent.id} className="kalam-glass-subtle rounded-xl p-3.5">
              <div className="text-[11px] text-[#D4AF37]">
                <span className="font-mono-tabular">#{agent.id}</span> · {agent.categoryLabel}
              </div>
              <p className="mt-1 text-sm font-medium text-[#F5F0E6]">{agent.name}</p>
              <p className="mt-0.5 text-xs text-[#A7A298]">{agent.focus}</p>
            </div>
          ))}
        </div>
      </section>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
