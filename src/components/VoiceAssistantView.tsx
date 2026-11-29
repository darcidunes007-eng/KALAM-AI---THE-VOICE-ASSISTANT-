import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  History,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  PhoneOff,
  Play,
  Radio,
  RotateCcw,
  Send,
  Settings,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GoldenMicOrb } from './GoldenMicOrb';
import {
  ComplaintPreviewEditorCard,
  OfficialWebsiteCards,
  ProblemDescriptionEditorCard,
} from './StructuredCards';
import { getLanguageByCode } from '../core/languages';
import type {
  AssistantTurnResponse,
  ComplaintDraftCard,
  ProblemDescriptionCard,
} from '../core/problemAnalyzer';
import {
  clampSilenceTimeoutSec,
  DEFAULT_SILENCE_TIMEOUT_SEC,
  getVoiceStatusDisplay,
  MAX_SILENCE_TIMEOUT_SEC,
  MIN_SILENCE_TIMEOUT_SEC,
  shouldAutoResumeListening,
  type VoiceSessionStatus,
} from '../core/voiceSession';
import {
  GeminiLiveVoiceSession,
  VoiceInputController,
  VoicePlaybackController,
} from '../services/voiceEngine';

export interface ChatTurnItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  languageCode: string;
  attachmentName?: string;
  structured?: AssistantTurnResponse;
}

export interface SessionAttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
  uploadedAt: string;
}

interface VoiceAssistantViewProps {
  languageCode: string;
  autoSpeak: boolean;
  reducedMotion: boolean;
  turns: ChatTurnItem[];
  onTurnsChange: (updater: (prev: ChatTurnItem[]) => ChatTurnItem[]) => void;
  onAttachmentRecorded: (att: SessionAttachmentItem) => void;
  onSaveProblemDraft: (card: ProblemDescriptionCard) => Promise<void>;
  onSaveComplaintDraft: (card: ComplaintDraftCard) => Promise<void>;
  canPersistCloud: boolean;
  onOpenLanguageSettings: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onToggleAutoSpeak: (next: boolean) => void;
  onNewConversation: () => void;
}

const SAMPLE_PROMPTS = [
  'My scholarship has been pending for two months.',
  'There is garbage accumulating near my street.',
  'How can I find the official website for a government certificate?',
];

const SILENCE_STORAGE_KEY = 'kalam_silence_timeout_sec';

function readInitialSilenceTimeout(): number {
  try {
    const raw = window.localStorage.getItem(SILENCE_STORAGE_KEY);
    if (!raw) return DEFAULT_SILENCE_TIMEOUT_SEC;
    return clampSilenceTimeoutSec(Number(raw));
  } catch {
    return DEFAULT_SILENCE_TIMEOUT_SEC;
  }
}

function getStatusBadgeMeta(
  status: VoiceSessionStatus,
  isMuted: boolean
): { label: string; dotClass: string; badgeClass: string } {
  if (status === 'listening') {
    if (isMuted) {
      return {
        label: 'Muted',
        dotClass: 'bg-amber-400',
        badgeClass: 'border-amber-400/35 bg-amber-950/40 text-amber-200',
      };
    }
    return {
      label: 'Listening',
      dotClass: 'bg-emerald-400 animate-pulse',
      badgeClass: 'border-emerald-400/35 bg-emerald-950/40 text-emerald-200',
    };
  }
  if (status === 'processing') {
    return {
      label: 'Processing',
      dotClass: 'bg-[#F2D785] animate-pulse',
      badgeClass: 'border-[#D4AF37]/40 bg-[#1A1509] text-[#F2D785]',
    };
  }
  if (status === 'speaking') {
    return {
      label: 'Speaking',
      dotClass: 'bg-sky-400 animate-pulse',
      badgeClass: 'border-sky-400/35 bg-sky-950/40 text-sky-200',
    };
  }
  if (status === 'paused') {
    return {
      label: 'Paused',
      dotClass: 'bg-amber-400',
      badgeClass: 'border-amber-400/35 bg-amber-950/40 text-amber-200',
    };
  }
  if (status === 'error') {
    return {
      label: 'Error',
      dotClass: 'bg-red-400',
      badgeClass: 'border-red-500/40 bg-red-950/40 text-red-200',
    };
  }
  return {
    label: 'Disconnected',
    dotClass: 'bg-[#6B675E]',
    badgeClass: 'border-white/15 bg-[#0D0E12] text-[#A7A298]',
  };
}

export function VoiceAssistantView({
  languageCode,
  autoSpeak,
  reducedMotion,
  turns,
  onTurnsChange,
  onAttachmentRecorded,
  onSaveProblemDraft,
  onSaveComplaintDraft,
  canPersistCloud,
  onOpenLanguageSettings,
  onOpenHistory,
  onOpenSettings,
  onToggleAutoSpeak,
  onNewConversation,
}: VoiceAssistantViewProps) {
  const lang = getLanguageByCode(languageCode);

  const [voiceStatus, setVoiceStatus] = useState<VoiceSessionStatus>('disconnected');
  const [isMuted, setIsMuted] = useState(false);
  const [silenceTimeoutSec, setSilenceTimeoutSec] = useState<number>(readInitialSilenceTimeout);
  const [silenceRemainingSec, setSilenceRemainingSec] = useState<number | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const [processingLabel, setProcessingLabel] = useState(lang.uiStrings.understandingStatus);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [speechState, setSpeechState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [showAgentsForId, setShowAgentsForId] = useState<string | null>(null);
  const [openDraftIds, setOpenDraftIds] = useState<Record<string, boolean>>({});
  const [mobileOrbExpanded, setMobileOrbExpanded] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  // Attachment state
  const [pendingAttachment, setPendingAttachment] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    sizeBytes: number;
    previewUrl?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live API streaming toggle
  const [liveModeActive, setLiveModeActive] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState<string | null>(null);

  const voiceInputRef = useRef<VoiceInputController | null>(null);
  const voiceOutputRef = useRef<VoicePlaybackController | null>(null);
  const liveSessionRef = useRef<GeminiLiveVoiceSession | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const autoScrollLockedRef = useRef(true);

  const turnsRef = useRef<ChatTurnItem[]>(turns);
  const autoSpeakRef = useRef(autoSpeak);
  const langCodeRef = useRef(languageCode);
  const voiceStatusRef = useRef<VoiceSessionStatus>(voiceStatus);
  const silenceTimeoutRef = useRef<number>(silenceTimeoutSec);
  const liveModeRef = useRef<boolean>(liveModeActive);

  turnsRef.current = turns;
  autoSpeakRef.current = autoSpeak;
  langCodeRef.current = languageCode;
  voiceStatusRef.current = voiceStatus;
  silenceTimeoutRef.current = silenceTimeoutSec;
  liveModeRef.current = liveModeActive;

  useEffect(() => {
    voiceInputRef.current?.setSilenceTimeoutSec(silenceTimeoutSec);
    try {
      window.localStorage.setItem(SILENCE_STORAGE_KEY, String(silenceTimeoutSec));
    } catch {
      // ignore storage failure
    }
  }, [silenceTimeoutSec]);

  useEffect(() => {
    const playback = new VoicePlaybackController();
    const input = new VoiceInputController();
    const live = new GeminiLiveVoiceSession();

    const returnToListeningIfActive = () => {
      if (liveModeRef.current) return;
      const shouldResume = shouldAutoResumeListening({
        sessionActive: input.isActive(),
        status: voiceStatusRef.current,
        isPausedByUser: input.isPaused(),
        hasFatalError: voiceStatusRef.current === 'error',
      });
      if (shouldResume) {
        input.setExternalPhase('listening');
        setVoiceStatus('listening');
      } else if (!input.isActive() && voiceStatusRef.current === 'speaking') {
        setVoiceStatus('disconnected');
      }
    };

    playback.onStateChange = (st) => {
      setSpeechState(st);
      if (st === 'speaking') {
        input.setExternalPhase('speaking');
        setVoiceStatus('speaking');
      } else if (st === 'idle') {
        if (voiceStatusRef.current === 'speaking' && !input.isActive()) {
          setVoiceStatus('disconnected');
        }
      }
    };
    playback.onFinished = () => {
      returnToListeningIfActive();
    };
    playback.onOutputLevel = (lvl) => setOutputLevel(lvl);
    playback.onError = (msg) => setErrorBanner(msg);

    input.onStatusChange = (st) => {
      setVoiceStatus(st);
      if (st !== 'listening') {
        setSilenceRemainingSec(null);
      }
    };
    input.onMuteChange = (muted) => setIsMuted(muted);
    input.onInputLevel = (lvl) => setInputLevel(lvl);
    input.onInterimTranscript = (text) => setInterimTranscript(text);
    input.onSilenceCountdown = (remaining) => setSilenceRemainingSec(remaining);
    input.onSpeechInterruption = () => {
      playback.stop(false);
      setSpeechState('idle');
      setVoiceStatus('listening');
    };
    input.onError = (msg) => {
      setErrorBanner(msg);
      setVoiceStatus('error');
    };
    input.onSessionEnd = (reason) => {
      setInterimTranscript('');
      setSilenceRemainingSec(null);
      if (reason === 'silence_timeout') {
        setSessionNotice(
          `Voice session paused after ${silenceTimeoutRef.current}s of silence. Tap the mic to continue anytime.`
        );
      }
    };
    input.onFinalTranscript = (text) => {
      setInterimTranscript('');
      void submitUserTurn(text);
    };

    live.onLevel = (lvl) => setInputLevel(lvl);
    live.onStatus = (st, msg) => {
      if (st === 'connecting') {
        setLiveStatusText('Connecting Live Voice stream...');
        setVoiceStatus('processing');
      } else if (st === 'live') {
        setLiveStatusText('Live Voice active — speak naturally');
        setVoiceStatus('listening');
      } else if (st === 'error') {
        setErrorBanner(msg || 'Live Voice encountered an error.');
        setLiveModeActive(false);
        setLiveStatusText(null);
        setVoiceStatus('error');
      } else if (st === 'closed') {
        setLiveModeActive(false);
        setLiveStatusText(null);
        setVoiceStatus('disconnected');
      }
    };
    live.onTranscript = (role, text) => {
      const clean = text.trim();
      if (!clean) return;
      onTurnsChange((prev) => [
        ...prev,
        {
          id: `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: clean,
          languageCode: langCodeRef.current,
        },
      ]);
    };

    voiceOutputRef.current = playback;
    voiceInputRef.current = input;
    liveSessionRef.current = live;

    return () => {
      playback.stop(false);
      input.end('user');
      live.disconnect();
    };
  }, []);

  // Scroll right chat area smoothly to bottom when new messages or live speech arrive
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    if (autoScrollLockedRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
      setShowJumpToLatest(false);
    }
  }, [turns, interimTranscript, voiceStatus, reducedMotion]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    autoScrollLockedRef.current = nearBottom;
    setShowJumpToLatest(!nearBottom && turns.length > 0);
  };

  const jumpToLatest = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    autoScrollLockedRef.current = true;
    setShowJumpToLatest(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const submitUserTurn = async (rawQuery: string) => {
    const query = rawQuery.trim();
    const attachment = pendingAttachment;
    if (!query && !attachment) return;

    // Interrupt any active speech immediately
    voiceOutputRef.current?.stop(false);
    setErrorBanner(null);
    setSessionNotice(null);

    const userText = query || `Please explain this attached document: ${attachment?.fileName}`;
    const userTurnId = `u_${Date.now()}`;

    autoScrollLockedRef.current = true;
    onTurnsChange((prev) => [
      ...prev,
      {
        id: userTurnId,
        role: 'user',
        text: userText,
        languageCode: langCodeRef.current,
        attachmentName: attachment?.fileName,
      },
    ]);

    setTextInput('');
    setPendingAttachment(null);

    if (voiceInputRef.current?.isActive() && !voiceInputRef.current.isPaused()) {
      voiceInputRef.current.setExternalPhase('processing');
    }
    setVoiceStatus('processing');
    setProcessingLabel(lang.uiStrings.understandingStatus);

    const researchTimer = window.setTimeout(() => {
      setProcessingLabel(lang.uiStrings.checkingInfoStatus);
    }, 1100);

    try {
      const historyPayload = turnsRef.current.slice(-14).map((t) => ({
        role: t.role,
        text: t.text,
      }));

      const res = await fetch('/api/assistant/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userText,
          languageCode: langCodeRef.current,
          history: historyPayload,
          isVoiceMode: autoSpeakRef.current,
          attachment: attachment
            ? {
                fileName: attachment.fileName,
                mimeType: attachment.mimeType,
                base64Data: attachment.base64Data,
              }
            : undefined,
        }),
      });

      const data = await res.json();
      window.clearTimeout(researchTimer);

      if (!res.ok) {
        const errMsg = (data as { message?: string }).message || 'Request failed. Please retry.';
        setErrorBanner(errMsg);
        if (voiceInputRef.current?.isActive() && !voiceInputRef.current.isPaused()) {
          voiceInputRef.current.setExternalPhase('listening');
          setVoiceStatus('listening');
        } else {
          setVoiceStatus('error');
        }
        return;
      }

      const structured = data as AssistantTurnResponse;
      const assistantText =
        structured.replyText?.trim() ||
        [
          structured.understandingYourProblem,
          structured.followUpQuestion ? `\n${structured.followUpQuestion}` : '',
        ]
          .filter(Boolean)
          .join(' ');

      const assistantTurnId = `a_${Date.now()}`;
      autoScrollLockedRef.current = true;
      onTurnsChange((prev) => [
        ...prev,
        {
          id: assistantTurnId,
          role: 'assistant',
          text: assistantText,
          languageCode: langCodeRef.current,
          structured,
        },
      ]);

      const speechText = (structured.spokenSummary || assistantText).trim();
      if (autoSpeakRef.current && speechText) {
        if (voiceInputRef.current?.isActive() && !voiceInputRef.current.isPaused()) {
          voiceInputRef.current.setExternalPhase('speaking');
        }
        setVoiceStatus('speaking');
        void voiceOutputRef.current?.speak(speechText, langCodeRef.current);
      } else if (voiceInputRef.current?.isActive() && !voiceInputRef.current.isPaused()) {
        voiceInputRef.current.setExternalPhase('listening');
        setVoiceStatus('listening');
      } else {
        setVoiceStatus(voiceInputRef.current?.isPaused() ? 'paused' : 'disconnected');
      }
    } catch {
      window.clearTimeout(researchTimer);
      setErrorBanner('Network error while contacting KALAM AI. Check your connection and retry.');
      if (voiceInputRef.current?.isActive() && !voiceInputRef.current.isPaused()) {
        voiceInputRef.current.setExternalPhase('listening');
        setVoiceStatus('listening');
      } else {
        setVoiceStatus('error');
      }
    }
  };

  const handleOrbPrimaryAction = async () => {
    setErrorBanner(null);
    setSessionNotice(null);

    if (liveModeActive) {
      liveSessionRef.current?.disconnect();
      setLiveModeActive(false);
      setLiveStatusText(null);
      setVoiceStatus('disconnected');
      return;
    }

    // Natural interruption when user taps mic while AI is speaking
    if (speechState === 'speaking' || speechState === 'paused' || voiceStatus === 'speaking') {
      voiceOutputRef.current?.stop(false);
      if (voiceInputRef.current?.isActive()) {
        if (voiceInputRef.current.isPaused()) {
          await voiceInputRef.current.resume();
        } else {
          voiceInputRef.current.setExternalPhase('listening');
          setVoiceStatus('listening');
        }
        return;
      }
    }

    if (voiceStatus === 'paused' || voiceStatus === 'error') {
      await voiceInputRef.current?.resume();
      return;
    }

    if (voiceInputRef.current?.isActive()) {
      // If muted, tapping orb unmutes for quick speech; otherwise pauses listening cleanly
      if (isMuted) {
        voiceInputRef.current.setMuted(false);
      } else {
        voiceInputRef.current.pause();
      }
      return;
    }

    await voiceInputRef.current?.start(languageCode, silenceTimeoutSec);
  };

  const handlePauseOrResume = async () => {
    setErrorBanner(null);
    setSessionNotice(null);
    if (voiceStatus === 'paused' || voiceStatus === 'error') {
      await voiceInputRef.current?.resume();
    } else if (voiceInputRef.current?.isActive()) {
      voiceInputRef.current.pause();
    } else {
      await voiceInputRef.current?.start(languageCode, silenceTimeoutSec);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    if (liveModeActive) {
      liveSessionRef.current?.setMuted(nextMuted);
      setIsMuted(nextMuted);
      return;
    }
    voiceInputRef.current?.setMuted(nextMuted);
  };

  const handleEndConversation = () => {
    setErrorBanner(null);
    setSessionNotice(null);
    voiceOutputRef.current?.stop(false);
    if (liveModeActive) {
      liveSessionRef.current?.disconnect();
      setLiveModeActive(false);
      setLiveStatusText(null);
    }
    voiceInputRef.current?.end('user');
    setIsMuted(false);
    setVoiceStatus('disconnected');
  };

  const handleToggleLiveStream = async () => {
    setErrorBanner(null);
    setSessionNotice(null);
    voiceOutputRef.current?.stop(false);
    voiceInputRef.current?.end('user');

    if (liveModeActive) {
      liveSessionRef.current?.disconnect();
      setLiveModeActive(false);
      setLiveStatusText(null);
      setVoiceStatus('disconnected');
      return;
    }

    setLiveModeActive(true);
    await liveSessionRef.current?.connect(languageCode);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setErrorBanner('Unsupported file type. Please upload JPEG, PNG, WebP images or a PDF notice.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorBanner('File is larger than 8 MB. Please choose a smaller document or image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64Data = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      const previewUrl = file.type.startsWith('image/') ? result : undefined;

      setPendingAttachment({
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        sizeBytes: file.size,
        previewUrl,
      });

      onAttachmentRecorded({
        id: `att_${Date.now()}`,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        previewUrl,
        uploadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    };
    reader.readAsDataURL(file);
  };

  const statusLabel =
    liveStatusText ??
    getVoiceStatusDisplay(
      voiceStatus,
      isMuted,
      lang.uiStrings.tapToSpeak,
      lang.uiStrings.listeningHint,
      processingLabel
    );

  const badgeMeta = getStatusBadgeMeta(voiceStatus, isMuted);
  const sessionActive = voiceInputRef.current?.isActive() || liveModeActive || voiceStatus !== 'disconnected';

  return (
    <div
      className="mx-auto flex w-full max-w-7xl flex-1 min-h-0 flex-col gap-3 px-3 py-3 sm:px-6 md:flex-row md:gap-5 md:py-4"
      dir={lang.rtl ? 'rtl' : 'ltr'}
    >
      {/* LEFT PANEL — Always-Accessible Voice Assistant */}
      <aside
        aria-label="Voice Assistant Panel"
        className="kalam-glass flex shrink-0 flex-col justify-between rounded-2xl p-3.5 sm:p-4 md:h-full md:w-[360px] md:overflow-y-auto lg:w-[400px]"
      >
        {/* Top language + live state strip */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenLanguageSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D0E12] px-2.5 py-1 text-xs font-medium text-[#E8E2D5] hover:border-[#D4AF37]"
              title="Change active language"
            >
              <Globe className="h-3.5 w-3.5 text-[#E8C975]" />
              <span className="max-w-[130px] truncate">{lang.nativeName}</span>
            </button>

            <div className="flex items-center gap-2">
              <span
                data-testid="voice-status-badge"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${badgeMeta.badgeClass}`}
              >
                <span className={`h-2 w-2 rounded-full ${badgeMeta.dotClass}`} />
                <span>{badgeMeta.label}</span>
              </span>

              <button
                type="button"
                onClick={() => setMobileOrbExpanded((v) => !v)}
                aria-expanded={mobileOrbExpanded}
                className="rounded-lg border border-white/15 bg-[#0D0E12] px-2.5 py-1 text-[11px] text-[#C7C1B5] md:hidden"
              >
                {mobileOrbExpanded ? 'Less' : 'Orb & Settings'}
              </button>
            </div>
          </div>

          {!lang.capabilities.webSpeechRecognition && (
            <p className="mt-2 text-[11px] text-[#8E897E]">
              {lang.capabilities.browserSpeechFallbackNote}
            </p>
          )}
        </div>

        {/* Desktop Orb + Optional Expanded Mobile Orb */}
        <div className={`${mobileOrbExpanded ? 'flex' : 'hidden'} md:flex flex-col items-center py-2`}>
          <GoldenMicOrb
            status={voiceStatus}
            isMuted={isMuted}
            inputLevel={inputLevel}
            outputLevel={outputLevel}
            statusLabel={statusLabel}
            reducedMotion={reducedMotion}
            onToggleMic={() => void handleOrbPrimaryAction()}
          />

          {interimTranscript && (
            <p
              aria-live="polite"
              className="mt-2 max-w-xs rounded-lg border border-[#D4AF37]/20 bg-[#0D0E12]/80 px-3 py-1.5 text-center text-xs italic text-[#E8E2D5]"
            >
              “{interimTranscript}”
            </p>
          )}

          {voiceStatus === 'listening' && !isMuted && silenceRemainingSec !== null && (
            <p className="mt-1.5 font-mono-tabular text-[11px] text-[#8E897E]">
              Auto-pause after {silenceRemainingSec}s of silence
            </p>
          )}
        </div>

        {/* Compact mobile voice bar when orb is collapsed */}
        {!mobileOrbExpanded && (
          <div className="mt-2 flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => void handleOrbPrimaryAction()}
              disabled={voiceStatus === 'processing'}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                voiceStatus === 'disconnected'
                  ? 'bg-[#D4AF37] text-[#060608]'
                  : 'border border-[#D4AF37]/50 bg-[#171309] text-[#F2D785]'
              }`}
            >
              <Mic className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {voiceStatus === 'disconnected' ? 'Start Continuous Voice' : statusLabel}
              </span>
            </button>
            {turns.some((t) => t.role === 'assistant') && speechState === 'idle' && (
              <button
                type="button"
                onClick={() => void voiceOutputRef.current?.replay()}
                aria-label="Replay last reply"
                className="rounded-xl border border-white/15 bg-[#0D0E12] p-2 text-[#E8C975]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Session Controls + Silence Timeout + Audio Preferences */}
        <div
          className={`mt-3 space-y-3 border-t border-white/10 pt-3 ${
            mobileOrbExpanded || voiceStatus !== 'disconnected' ? 'block' : 'hidden md:block'
          }`}
        >
          {/* Primary Continuous Voice Controls */}
          <div className={voiceStatus === 'disconnected' ? 'hidden md:grid md:grid-cols-3 md:gap-2' : 'grid grid-cols-3 gap-2'}>
            {voiceStatus === 'disconnected' ? (
              <button
                type="button"
                onClick={() => void handleOrbPrimaryAction()}
                className="col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-3 py-2.5 text-xs font-semibold text-[#060608] transition-colors hover:bg-[#E8C975]"
              >
                <Mic className="h-4 w-4" />
                <span>Start Continuous Voice</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handlePauseOrResume()}
                  disabled={liveModeActive || voiceStatus === 'processing'}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0E12] px-2.5 py-2 text-xs font-medium text-[#E8E2D5] hover:border-[#D4AF37] disabled:opacity-45"
                >
                  {voiceStatus === 'paused' || voiceStatus === 'error' ? (
                    <>
                      <Play className="h-3.5 w-3.5 text-[#F2D785]" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5 text-[#E8C975]" />
                      <span>Pause</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-pressed={isMuted}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium ${
                    isMuted
                      ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                      : 'border-white/15 bg-[#0D0E12] text-[#E8E2D5] hover:border-[#D4AF37]'
                  }`}
                >
                  {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#E8C975]" />}
                  <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleEndConversation}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/35 bg-red-950/30 px-2.5 py-2 text-xs font-medium text-red-200 hover:border-red-400"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>End</span>
                </button>
              </>
            )}
          </div>

          {/* Speech playback quick controls when speaking or when assistant has replied */}
          {(speechState !== 'idle' || turns.some((t) => t.role === 'assistant')) && (
            <div className="flex flex-wrap items-center gap-2">
              {speechState === 'speaking' && (
                <button
                  type="button"
                  onClick={() => voiceOutputRef.current?.stop(false)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-950/30 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:border-sky-300"
                >
                  <Square className="h-3 w-3" />
                  <span>Stop AI Speech</span>
                </button>
              )}
              {turns.some((t) => t.role === 'assistant') && speechState === 'idle' && (
                <button
                  type="button"
                  onClick={() => void voiceOutputRef.current?.replay()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0D0E12] px-2.5 py-1.5 text-[11px] text-[#D8D3C8] hover:border-[#D4AF37]"
                >
                  <RotateCcw className="h-3 w-3 text-[#E8C975]" />
                  <span>Replay Last Reply</span>
                </button>
              )}
            </div>
          )}

          {/* Silence Detection Timeout Slider (10-30s, default 20s) */}
          <div className={`${mobileOrbExpanded ? 'block' : 'hidden'} md:block rounded-xl border border-white/10 bg-[#08090C] px-3 py-2.5`}>
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="silence-timeout-slider" className="font-medium text-[#C7C1B5]">
                Silence Timeout
              </label>
              <span className="font-mono-tabular font-semibold text-[#F2D785]">
                {silenceTimeoutSec}s
              </span>
            </div>
            <input
              id="silence-timeout-slider"
              type="range"
              min={MIN_SILENCE_TIMEOUT_SEC}
              max={MAX_SILENCE_TIMEOUT_SEC}
              step={1}
              value={silenceTimeoutSec}
              onChange={(e) => setSilenceTimeoutSec(clampSilenceTimeoutSec(Number(e.target.value)))}
              aria-label="Silence detection timeout in seconds"
              className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#D4AF37]"
            />
            <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[#6B675E]">
              <span>10s</span>
              <span>20s default</span>
              <span>30s</span>
            </div>
          </div>

          {/* Secondary Mode Toggles */}
          <div className={`${mobileOrbExpanded ? 'grid' : 'hidden'} md:grid grid-cols-2 gap-2`}>
            <button
              type="button"
              onClick={() => onToggleAutoSpeak(!autoSpeak)}
              aria-pressed={autoSpeak}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                autoSpeak
                  ? 'border-[#D4AF37]/40 bg-[#16130B] text-[#F2D785]'
                  : 'border-white/12 bg-[#0D0E12] text-[#A7A298]'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{autoSpeak ? 'Voice On' : 'Voice Muted'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleLiveStream}
              aria-pressed={liveModeActive}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                liveModeActive
                  ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                  : 'border-white/12 bg-[#0D0E12] text-[#E8E2D5] hover:border-[#D4AF37]'
              }`}
            >
              <Radio className="h-3.5 w-3.5 text-[#E8C975]" />
              <span>{liveModeActive ? 'End Stream' : 'Live Stream'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL — Independently Scrollable Live Chat History + Fixed Bottom Input */}
      <section
        aria-label="Live Chat Conversation"
        className="relative flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#08090D]/90 md:h-full md:min-h-0"
      >
        {/* Chat Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0A0B0F]/95 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F0E6]">Citizen Conversation</h2>
            <p className="text-[11px] text-[#8E897E]">
              {turns.length === 0
                ? 'Voice and typed messages appear together here'
                : `${turns.length} ${turns.length === 1 ? 'message' : 'messages'} · ${lang.englishName}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  voiceOutputRef.current?.stop(false);
                  onNewConversation();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#0D0E12] px-2.5 py-1.5 text-xs text-[#C7C1B5] hover:border-[#D4AF37] hover:text-[#F2D785]"
              >
                <span>New Topic</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0D0E12] px-2.5 py-1.5 text-xs text-[#E8E2D5] hover:border-[#D4AF37]"
            >
              <History className="h-3.5 w-3.5 text-[#E8C975]" />
              <span className="hidden sm:inline">History</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open assistant settings"
              className="rounded-lg border border-white/12 bg-[#0D0E12] p-1.5 text-[#C7C1B5] hover:border-[#D4AF37] hover:text-[#F2D785]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Alerts & Recovery Banner */}
        {(errorBanner || sessionNotice) && (
          <div className="shrink-0 space-y-2 border-b border-white/10 bg-[#0B0C10] px-4 py-2.5 sm:px-5">
            {errorBanner && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2 text-xs text-red-200"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-300" />
                  <span>{errorBanner}</span>
                </div>
                <div className="flex items-center gap-2">
                  {voiceStatus === 'error' && (
                    <button
                      type="button"
                      onClick={() => void handlePauseOrResume()}
                      className="rounded-lg border border-red-300/40 bg-red-900/50 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-800/60"
                    >
                      Resume Voice
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    aria-label="Dismiss error"
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {sessionNotice && !errorBanner && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#14110A] px-3.5 py-2 text-xs text-[#E8E2D5]">
                <span>{sessionNotice}</span>
                <div className="flex items-center gap-2">
                  {!sessionActive && (
                    <button
                      type="button"
                      onClick={() => void handleOrbPrimaryAction()}
                      className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-semibold text-[#060608] hover:bg-[#E8C975]"
                    >
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSessionNotice(null)}
                    aria-label="Dismiss notice"
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Independently Scrollable Chat Messages Area */}
        <div
          ref={chatScrollRef}
          onScroll={handleChatScroll}
          data-testid="chat-scroll-container"
          className="flex-1 min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
        >
          {turns.length === 0 ? (
            <div className="mx-auto my-6 max-w-xl rounded-2xl border border-white/10 bg-[#0D0E12]/80 p-6 text-center">
              <p className="text-base font-medium text-[#F5F0E6]">{lang.uiStrings.greeting}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#A7A298]">
                Start speaking with the microphone on the left, or type your question below. KALAM AI remembers your conversation context and keeps questions natural.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitUserTurn(prompt)}
                    className="rounded-xl border border-[#D4AF37]/25 bg-[#08090C] px-3.5 py-2 text-left text-xs text-[#E8E2D5] transition-colors hover:border-[#E8C975] hover:text-[#F2D785]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn) => {
              const isUser = turn.role === 'user';
              const s = turn.structured;
              const isClarifying = s?.responseStage === 'clarifying';
              const hasFinalDetails =
                !isClarifying &&
                Boolean(
                  s &&
                    (s.whatYouCanDo.length > 0 ||
                      (s.requiredDocuments?.length ?? 0) > 0 ||
                      (s.verifiedContacts?.length ?? 0) > 0 ||
                      s.websiteCards.length > 0 ||
                      s.complaintCard ||
                      s.problemCard)
                );

              return (
                <div
                  key={turn.id}
                  data-testid={isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`rounded-2xl px-4 py-3.5 ${
                      isUser
                        ? 'max-w-[85%] rounded-br-sm border border-[#D4AF37]/35 bg-[#1B160B] text-[#F5F0E6] sm:max-w-[78%]'
                        : 'w-full max-w-[95%] rounded-bl-sm border border-white/10 bg-[#0E1016] text-[#E8E2D5] sm:max-w-[88%]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#A7A298]">
                      <span className="font-semibold text-[#E8C975]">
                        {isUser ? 'You' : 'KALAM AI'}
                      </span>
                      {turn.attachmentName && (
                        <span className="inline-flex items-center gap-1 text-[#C7C1B5]">
                          <FileText className="h-3 w-3" />
                          {turn.attachmentName}
                        </span>
                      )}
                    </div>

                    {isUser || !s ? (
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#F5F0E6]">
                        {turn.text}
                      </p>
                    ) : isClarifying ? (
                      <div className="mt-1.5 space-y-2 text-sm leading-relaxed text-[#F5F0E6]">
                        <p className="whitespace-pre-wrap">{s.replyText || turn.text}</p>
                        {s.followUpQuestion &&
                          !(s.replyText || '').includes(s.followUpQuestion) && (
                            <p className="font-medium text-[#F2D785]">{s.followUpQuestion}</p>
                          )}
                      </div>
                    ) : (
                      <div className="mt-1.5 space-y-3.5 text-sm text-[#E8E2D5]">
                        <p className="whitespace-pre-wrap leading-relaxed text-[#F5F0E6]">
                          {s.replyText || s.understandingYourProblem || turn.text}
                        </p>

                        {s.relevantInformation.length > 0 && (
                          <div>
                            <h3 className="text-xs font-semibold text-[#E8C975]">
                              Key Guidance
                            </h3>
                            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#D8D3C8]">
                              {s.relevantInformation.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {s.whatYouCanDo.length > 0 && (
                          <div>
                            <h3 className="text-xs font-semibold text-[#E8C975]">
                              Next Steps
                            </h3>
                            <ol className="mt-1 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-[#D8D3C8]">
                              {s.whatYouCanDo.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {(s.requiredDocuments?.length ?? 0) > 0 && (
                          <div>
                            <h3 className="text-xs font-semibold text-[#E8C975]">
                              Required Documents &amp; Evidence
                            </h3>
                            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#D8D3C8]">
                              {s.requiredDocuments!.map((docItem, idx) => (
                                <li key={idx}>{docItem}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {(s.verifiedContacts?.length ?? 0) > 0 && (
                          <div>
                            <h3 className="text-xs font-semibold text-[#E8C975]">
                              Verified Authorities &amp; Contacts
                            </h3>
                            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#D8D3C8]">
                              {s.verifiedContacts!.map((contact, idx) => (
                                <li key={idx}>{contact}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {s.websiteCards.length > 0 && (
                          <div>
                            {s.officialWebsiteSummary && (
                              <p className="text-xs text-[#C7C1B5]">{s.officialWebsiteSummary}</p>
                            )}
                            <OfficialWebsiteCards cards={s.websiteCards} />
                          </div>
                        )}

                        {s.problemCard && (
                          <ProblemDescriptionEditorCard
                            initialCard={s.problemCard}
                            onSaveDraft={onSaveProblemDraft}
                            canSave={canPersistCloud}
                          />
                        )}

                        {s.complaintCard && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenDraftIds((prev) => ({ ...prev, [turn.id]: !prev[turn.id] }))
                              }
                              aria-expanded={Boolean(openDraftIds[turn.id])}
                              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#14110A] px-3.5 py-2 text-xs font-medium text-[#F2D785] hover:border-[#F2D785]"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>
                                {openDraftIds[turn.id]
                                  ? 'Hide Written Draft'
                                  : `Review & Edit Draft: ${s.complaintCard.title}`}
                              </span>
                            </button>
                            {openDraftIds[turn.id] && (
                              <ComplaintPreviewEditorCard
                                initialCard={s.complaintCard}
                                onSaveDraft={onSaveComplaintDraft}
                                canSave={canPersistCloud}
                              />
                            )}
                          </div>
                        )}

                        {hasFinalDetails && s.importantNote && (
                          <p className="border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-[#8E897E]">
                            {s.importantNote}
                          </p>
                        )}

                        {s.agentsUsed.length > 0 && (
                          <div className="border-t border-white/8 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setShowAgentsForId((cur) => (cur === turn.id ? null : turn.id))
                              }
                              aria-expanded={showAgentsForId === turn.id}
                              className="inline-flex items-center gap-1.5 text-[11px] text-[#8E897E] hover:text-[#F2D785]"
                            >
                              <span>
                                {s.agentsUsed.length} specialists coordinated
                                {s.researchPerformed ? ' · Web research executed' : ''}
                              </span>
                              {showAgentsForId === turn.id ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                            {showAgentsForId === turn.id && (
                              <div className="mt-2 grid gap-1.5 text-[11px] text-[#C7C1B5] sm:grid-cols-2">
                                {s.agentsUsed.map((ag) => (
                                  <div key={ag.id} className="rounded bg-[#08090C] px-2.5 py-1.5">
                                    <span className="font-mono-tabular text-[#D4AF37]">#{ag.id}</span>{' '}
                                    {ag.name} ·{' '}
                                    <span className="text-[#8E897E]">{ag.categoryLabel}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {voiceStatus === 'processing' && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm border border-[#D4AF37]/25 bg-[#0E1016] px-4 py-3 text-xs text-[#E8C975]">
                {processingLabel}
              </div>
            </div>
          )}
        </div>

        {/* Jump to latest floating button when user scrolled up */}
        {showJumpToLatest && (
          <div className="pointer-events-none absolute bottom-20 right-5 z-20">
            <button
              type="button"
              onClick={jumpToLatest}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#12100A]/95 px-3 py-1.5 text-xs font-medium text-[#F2D785] shadow-lg hover:bg-[#1E190E]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>Latest</span>
            </button>
          </div>
        )}

        {/* Fixed Bottom Message Input Composer */}
        <div className="shrink-0 border-t border-white/10 bg-[#0A0B0F]/95 p-3 sm:p-4">
          {pendingAttachment && (
            <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#0B0C10] p-2">
              <div className="flex items-center gap-3 overflow-hidden">
                {pendingAttachment.previewUrl ? (
                  <img
                    src={pendingAttachment.previewUrl}
                    alt={pendingAttachment.fileName}
                    className="h-9 w-9 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded bg-[#1A160C] text-[#E8C975]">
                    <FileText className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#F5F0E6]">
                    {pendingAttachment.fileName}
                  </p>
                  <p className="text-[11px] text-[#A7A298]">
                    {(pendingAttachment.sizeBytes / 1024).toFixed(0)} KB · Do not upload OTPs or PINs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                aria-label="Remove attachment"
                className="rounded p-1 text-[#A7A298] hover:text-red-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitUserTurn(textInput);
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach notice, image, or PDF document"
              title="Attach notice, screenshot, or PDF (do not upload OTPs or PINs)"
              className="rounded-xl border border-white/15 bg-[#08090C] p-2.5 text-[#C7C1B5] transition-colors hover:border-[#D4AF37] hover:text-[#F2D785]"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              aria-label="Ask a question or reply to KALAM AI"
              placeholder={lang.uiStrings.placeholderInput}
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#08090C] px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#6B675E] focus:border-[#D4AF37]"
            />

            <button
              type="submit"
              disabled={voiceStatus === 'processing' || (!textInput.trim() && !pendingAttachment)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{lang.uiStrings.sendButton}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
