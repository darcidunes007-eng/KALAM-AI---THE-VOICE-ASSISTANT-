import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Globe,
  HelpCircle,
  History,
  Info,
  Menu,
  Mic,
  Paperclip,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  addMessage,
  auth,
  createConversation,
  deleteConversation,
  deleteDraft,
  ensureUserProfile,
  saveDraft,
  signOutUser,
  subscribeConversations,
  subscribeDrafts,
  subscribeMessages,
  updateConversationMeta,
  updateUserPreferences,
  type ConversationRecord,
  type SavedDraftRecord,
  type UserProfileRecord,
} from './services/firebase';
import { StarfieldCanvas } from './components/StarfieldCanvas';
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { LanguageSelection } from './components/LanguageSelection';
import {
  VoiceAssistantView,
  type ChatTurnItem,
  type SessionAttachmentItem,
} from './components/VoiceAssistantView';
import { InformationHubView } from './components/InformationHubView';
import {
  AttachmentsView,
  ConversationHistoryView,
  HelpAboutView,
  ProfileSettingsView,
} from './components/SecondaryViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import type {
  AssistantTurnResponse,
  ComplaintDraftCard,
  ProblemDescriptionCard,
} from './core/problemAnalyzer';

type JourneyStage = 'landing' | 'auth' | 'language' | 'workspace';
type WorkspaceTab =
  | 'assistant'
  | 'hub'
  | 'history'
  | 'language'
  | 'attachments'
  | 'profile'
  | 'help';

function AppShell() {
  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [stage, setStage] = useState<JourneyStage>(isAutostart ? 'workspace' : 'landing');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('assistant');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);

  const [languageCode, setLanguageCode] = useState<string>('en');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [drafts, setDrafts] = useState<SavedDraftRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurnItem[]>([]);
  const [attachments, setAttachments] = useState<SessionAttachmentItem[]>([]);

  const syncedMsgIdsRef = useRef<Set<string>>(new Set());
  const activeConvIdRef = useRef<string | null>(null);
  activeConvIdRef.current = activeConversationId;

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthUser(null);
        setUnverifiedUser(null);
        setProfile(null);
        setConversations([]);
        setDrafts([]);
        return;
      }

      if (!user.emailVerified) {
        setUnverifiedUser(user);
        setAuthUser(null);
        return;
      }

      setUnverifiedUser(null);
      setAuthUser(user);
      try {
        const userProf = await ensureUserProfile(user, languageCode);
        setProfile(userProf);
        setLanguageCode(userProf.preferredLanguage);
        setAutoSpeak(userProf.voiceAutoPlay);
        setReducedMotion(userProf.reducedMotion);
        setStage((cur) => (cur === 'auth' ? 'language' : cur));
      } catch (err) {
        console.error('Failed loading profile:', err);
      }
    });

    return () => unsub();
  }, []);

  // Subscribe to user's private conversations and saved drafts
  useEffect(() => {
    if (!authUser) return;
    const unsubConvs = subscribeConversations(
      authUser.uid,
      (rows) => setConversations(rows),
      (err) => console.error('Conversations listener error:', err)
    );
    const unsubDrafts = subscribeDrafts(
      authUser.uid,
      (rows) => setDrafts(rows),
      (err) => console.error('Drafts listener error:', err)
    );
    return () => {
      unsubConvs();
      unsubDrafts();
    };
  }, [authUser]);

  // Load messages when user opens a conversation from History
  useEffect(() => {
    if (!authUser || !activeConversationId) return;
    const unsub = subscribeMessages(
      authUser.uid,
      activeConversationId,
      (rows) => {
        const mapped: ChatTurnItem[] = rows.map((m) => {
          syncedMsgIdsRef.current.add(m.id);
          let structured: AssistantTurnResponse | undefined;
          if (m.structuredPayload) {
            try {
              structured = JSON.parse(m.structuredPayload) as AssistantTurnResponse;
            } catch {
              structured = undefined;
            }
          }
          return {
            id: m.id,
            role: m.role,
            text: m.text,
            languageCode: m.languageCode,
            structured,
          };
        });
        setTurns(mapped);
      },
      (err) => console.error('Messages listener error:', err)
    );
    return () => unsub();
  }, [authUser, activeConversationId]);

  const handleTurnsChange = useCallback(
    (updater: (prev: ChatTurnItem[]) => ChatTurnItem[]) => {
      setTurns((prev) => {
        const next = updater(prev);
        // Persist newly added turns to Firestore if signed in
        if (authUser) {
          const newItems = next.slice(prev.length);
          if (newItems.length > 0) {
            void (async () => {
              let convId = activeConvIdRef.current;
              if (!convId) {
                const firstUser = newItems.find((m) => m.role === 'user');
                convId = await createConversation(
                  authUser.uid,
                  firstUser?.text.slice(0, 80) || 'Citizen Inquiry',
                  languageCode
                );
                activeConvIdRef.current = convId;
                setActiveConversationId(convId);
              }
              for (const item of newItems) {
                if (syncedMsgIdsRef.current.has(item.id)) continue;
                syncedMsgIdsRef.current.add(item.id);
                await addMessage(authUser.uid, convId, {
                  role: item.role,
                  text: item.text,
                  languageCode: item.languageCode,
                  structuredPayload: item.structured ? JSON.stringify(item.structured) : undefined,
                });
              }
              const latest = next[next.length - 1];
              await updateConversationMeta(authUser.uid, convId, {
                title: next.find((m) => m.role === 'user')?.text.slice(0, 80) || 'Citizen Inquiry',
                languageCode,
                lastSummary: latest?.text.slice(0, 200) || '',
                messageCount: next.length,
              });
            })();
          }
        }
        return next;
      });
    },
    [authUser, languageCode]
  );

  const handleLanguageChange = async (code: string) => {
    setLanguageCode(code);
    if (authUser && profile) {
      const updated = { ...profile, preferredLanguage: code };
      setProfile(updated);
      await updateUserPreferences(authUser.uid, profile, { preferredLanguage: code });
    }
  };

  const handleToggleAutoSpeak = async (nextVal: boolean) => {
    setAutoSpeak(nextVal);
    if (authUser && profile) {
      const updated = { ...profile, voiceAutoPlay: nextVal };
      setProfile(updated);
      await updateUserPreferences(authUser.uid, profile, { voiceAutoPlay: nextVal });
    }
  };

  const handleToggleReducedMotion = async (nextVal: boolean) => {
    setReducedMotion(nextVal);
    if (authUser && profile) {
      const updated = { ...profile, reducedMotion: nextVal };
      setProfile(updated);
      await updateUserPreferences(authUser.uid, profile, { reducedMotion: nextVal });
    }
  };

  const handleSaveProblemDraft = async (card: ProblemDescriptionCard) => {
    if (!authUser) return;
    await saveDraft(authUser.uid, {
      draftType: 'problem',
      title: card.problem,
      summary: `${card.what} | Dept: ${card.department} | Next: ${card.nextStep}`,
      location: card.where,
      authority: card.department,
      officialUrl: '',
      status: 'draft',
    });
  };

  const handleSaveComplaintDraft = async (card: ComplaintDraftCard) => {
    if (!authUser) return;
    await saveDraft(authUser.uid, {
      draftType: 'complaint',
      title: card.title,
      summary: card.description,
      location: card.location,
      authority: card.responsibleAuthority,
      officialUrl: card.officialWebsite,
      status: 'ready',
    });
  };

  const handleRefreshSession = async () => {
    if (!unverifiedUser) return;
    await unverifiedUser.reload();
    if (unverifiedUser.emailVerified) {
      setAuthUser(unverifiedUser);
      setUnverifiedUser(null);
      const userProf = await ensureUserProfile(unverifiedUser, languageCode);
      setProfile(userProf);
      setStage('language');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveConversationId(null);
    setTurns([]);
    setStage('landing');
    setActiveTab('assistant');
  };

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: typeof Mic }> = [
    { id: 'assistant', label: 'Voice Assistant', icon: Mic },
    { id: 'hub', label: 'Information Hub', icon: Info },
    { id: 'history', label: 'History', icon: History },
    { id: 'language', label: 'Language', icon: Globe },
    { id: 'attachments', label: 'Attachments', icon: Paperclip },
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'help', label: 'Help & About', icon: HelpCircle },
  ];

  return (
    <div className="relative min-h-screen bg-[#060608] text-[#F5F0E6]">
      <StarfieldCanvas reducedMotion={reducedMotion} />

      {stage === 'landing' && (
        <LandingPage
          reducedMotion={reducedMotion}
          onGetStarted={() => {
            if (authUser) setStage('language');
            else setStage('auth');
          }}
        />
      )}

      {stage === 'auth' && (
        <AuthScreen
          onBack={() => setStage('landing')}
          unverifiedUser={unverifiedUser}
          onRefreshSession={handleRefreshSession}
          onAuthenticated={(user) => {
            if (user.emailVerified) {
              setStage('language');
            } else {
              setUnverifiedUser(user);
            }
          }}
        />
      )}

      {stage === 'language' && (
        <LanguageSelection
          selectedCode={languageCode}
          onSelect={(code) => void handleLanguageChange(code)}
          onContinue={() => {
            setActiveTab('assistant');
            setStage('workspace');
          }}
        />
      )}

      {stage === 'workspace' && (
        <div
          className={`relative z-10 flex flex-col ${
            activeTab === 'assistant' ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
          }`}
        >
          {/* Minimal 3-Zone Workspace Top Bar */}
          <header className="sticky top-0 z-30 shrink-0 border-b border-[#D4AF37]/15 bg-[#060608]/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setActiveTab('assistant')}
                className="font-display text-xl font-semibold tracking-wide text-[#F2D785] whitespace-nowrap shrink-0"
              >
                KALAM AI
              </button>

              <nav aria-label="Workspace navigation" className="hidden items-center gap-1 lg:flex">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#D4AF37]/18 text-[#F2D785]'
                          : 'text-[#C7C1B5] hover:text-[#F5F0E6]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('assistant')}
                  className="hidden rounded-lg border border-[#D4AF37]/35 px-3 py-1.5 text-xs font-medium text-[#F2D785] hover:bg-[#16130B] sm:inline-flex whitespace-nowrap shrink-0"
                >
                  Voice Mode
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  aria-expanded={mobileMenuOpen}
                  className="rounded-lg border border-white/15 p-2 text-[#E8E2D5] lg:hidden"
                >
                  {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mobileMenuOpen && (
              <nav
                aria-label="Mobile workspace navigation"
                className="grid grid-cols-2 gap-2 border-t border-white/10 bg-[#0B0C10] p-3 lg:hidden"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                        active ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#C7C1B5]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </header>

          <main
            className={
              activeTab === 'assistant'
                ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                : 'flex-1 pb-8'
            }
          >
            {activeTab === 'assistant' && (
              <VoiceAssistantView
                languageCode={languageCode}
                autoSpeak={autoSpeak}
                reducedMotion={reducedMotion}
                turns={turns}
                onTurnsChange={handleTurnsChange}
                onAttachmentRecorded={(att) => setAttachments((p) => [att, ...p])}
                onSaveProblemDraft={handleSaveProblemDraft}
                onSaveComplaintDraft={handleSaveComplaintDraft}
                canPersistCloud={Boolean(authUser)}
                onOpenLanguageSettings={() => setActiveTab('language')}
                onOpenHistory={() => setActiveTab('history')}
                onOpenSettings={() => setActiveTab('profile')}
                onToggleAutoSpeak={(next) => void handleToggleAutoSpeak(next)}
                onNewConversation={() => {
                  setActiveConversationId(null);
                  setTurns([]);
                }}
              />
            )}

            {activeTab === 'hub' && <InformationHubView languageCode={languageCode} />}

            {activeTab === 'history' && (
              <ConversationHistoryView
                conversations={conversations}
                drafts={drafts}
                isAuthenticated={Boolean(authUser)}
                onSelectConversation={(convId) => {
                  setActiveConversationId(convId);
                  setActiveTab('assistant');
                }}
                onDeleteConversation={async (convId) => {
                  if (!authUser) return;
                  await deleteConversation(authUser.uid, convId);
                  if (activeConversationId === convId) {
                    setActiveConversationId(null);
                    setTurns([]);
                  }
                }}
                onDeleteDraft={async (draftId) => {
                  if (!authUser) return;
                  await deleteDraft(authUser.uid, draftId);
                }}
              />
            )}

            {activeTab === 'language' && (
              <LanguageSelection
                title="Language Settings"
                selectedCode={languageCode}
                onSelect={(code) => void handleLanguageChange(code)}
                onContinue={() => setActiveTab('assistant')}
              />
            )}

            {activeTab === 'attachments' && (
              <AttachmentsView
                attachments={attachments}
                onGoToAssistant={() => setActiveTab('assistant')}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileSettingsView
                profile={profile}
                languageCode={languageCode}
                autoSpeak={autoSpeak}
                reducedMotion={reducedMotion}
                onToggleAutoSpeak={(v) => void handleToggleAutoSpeak(v)}
                onToggleReducedMotion={(v) => void handleToggleReducedMotion(v)}
                onChangeLanguage={() => setActiveTab('language')}
                onSignOut={handleSignOut}
                onSignInRequest={() => setStage('auth')}
              />
            )}

            {activeTab === 'help' && <HelpAboutView />}
          </main>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
