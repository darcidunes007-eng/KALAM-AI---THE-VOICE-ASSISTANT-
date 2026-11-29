export type VoiceSessionStatus =
  | 'disconnected'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'paused'
  | 'error';

export const DEFAULT_SILENCE_TIMEOUT_SEC = 20;
export const MIN_SILENCE_TIMEOUT_SEC = 10;
export const MAX_SILENCE_TIMEOUT_SEC = 30;
export const UTTERANCE_PAUSE_MS = 1700;

export function clampSilenceTimeoutSec(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_SILENCE_TIMEOUT_SEC;
  const rounded = Math.round(seconds);
  return Math.min(MAX_SILENCE_TIMEOUT_SEC, Math.max(MIN_SILENCE_TIMEOUT_SEC, rounded));
}

export function hasSilenceTimedOut(
  lastSpeechActivityMs: number,
  nowMs: number,
  silenceTimeoutSec: number,
  status: VoiceSessionStatus
): boolean {
  if (status !== 'listening') return false;
  if (!Number.isFinite(lastSpeechActivityMs) || !Number.isFinite(nowMs)) return false;
  const clamped = clampSilenceTimeoutSec(silenceTimeoutSec);
  return nowMs - lastSpeechActivityMs >= clamped * 1000;
}

export function shouldAutoResumeListening(params: {
  sessionActive: boolean;
  status: VoiceSessionStatus;
  isPausedByUser: boolean;
  hasFatalError: boolean;
}): boolean {
  if (!params.sessionActive) return false;
  if (params.isPausedByUser || params.hasFatalError) return false;
  if (params.status === 'disconnected' || params.status === 'paused' || params.status === 'error') {
    return false;
  }
  return true;
}

export function mergeTranscriptSegment(existingBuffer: string, nextSegment: string): string {
  const prev = existingBuffer.trim();
  const next = nextSegment.trim();
  if (!next) return prev;
  if (!prev) return next;
  if (prev.toLowerCase().endsWith(next.toLowerCase())) {
    return prev;
  }
  return `${prev} ${next}`;
}

export function getVoiceStatusDisplay(
  status: VoiceSessionStatus,
  isMuted: boolean,
  tapToSpeakHint: string,
  listeningHint: string,
  processingHint: string
): string {
  if (status === 'listening') {
    return isMuted ? 'Microphone muted — tap Unmute to speak' : listeningHint;
  }
  if (status === 'processing') {
    return processingHint;
  }
  if (status === 'speaking') {
    return 'Speaking response — speak or tap mic to interrupt';
  }
  if (status === 'paused') {
    return 'Listening paused — tap Resume to continue';
  }
  if (status === 'error') {
    return 'Voice connection interrupted — tap Resume to retry';
  }
  return tapToSpeakHint;
}
