import { getLanguageByCode } from '../core/languages';
import {
  clampSilenceTimeoutSec,
  DEFAULT_SILENCE_TIMEOUT_SEC,
  hasSilenceTimedOut,
  mergeTranscriptSegment,
  UTTERANCE_PAUSE_MS,
  type VoiceSessionStatus,
} from '../core/voiceSession';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export class VoicePlaybackController {
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private currentText = '';
  private currentLang = 'en';
  private isPausedState = false;
  private usingBrowserSpeech = false;
  private lastAudioUrl: string | null = null;
  private speechStartWatchdog: number | null = null;
  private speechMaxTimer: number | null = null;
  private speakSequenceId = 0;

  public onStateChange?: (state: 'idle' | 'speaking' | 'paused') => void;
  public onOutputLevel?: (level: number) => void;
  public onError?: (message: string) => void;
  public onFinished?: () => void;

  private clearSpeechTimers(): void {
    if (this.speechStartWatchdog !== null) {
      window.clearTimeout(this.speechStartWatchdog);
      this.speechStartWatchdog = null;
    }
    if (this.speechMaxTimer !== null) {
      window.clearTimeout(this.speechMaxTimer);
      this.speechMaxTimer = null;
    }
  }

  public stop(notifyFinished = false): void {
    this.speakSequenceId += 1;
    this.clearSpeechTimers();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.onplay = null;
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
    if (this.usingBrowserSpeech && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.usingBrowserSpeech = false;
    this.isPausedState = false;
    this.onOutputLevel?.(0);
    this.onStateChange?.('idle');
    if (notifyFinished) {
      this.onFinished?.();
    }
  }

  public pause(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
      this.isPausedState = true;
      this.onOutputLevel?.(0);
      this.onStateChange?.('paused');
    } else if (this.usingBrowserSpeech && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      this.isPausedState = true;
      this.onOutputLevel?.(0);
      this.onStateChange?.('paused');
    }
  }

  public resume(): void {
    if (this.audioEl && this.isPausedState) {
      this.isPausedState = false;
      void this.audioEl.play();
      this.onStateChange?.('speaking');
    } else if (this.usingBrowserSpeech && 'speechSynthesis' in window && this.isPausedState) {
      this.isPausedState = false;
      window.speechSynthesis.resume();
      this.onStateChange?.('speaking');
    }
  }

  public async replay(): Promise<void> {
    if (!this.currentText) return;
    if (this.lastAudioUrl) {
      this.playAudioUrl(this.lastAudioUrl, this.speakSequenceId);
      return;
    }
    await this.speak(this.currentText, this.currentLang);
  }

  public async speak(text: string, languageCode: string): Promise<void> {
    const cleanText = text.trim();
    if (!cleanText) {
      this.onFinished?.();
      return;
    }

    // Prevent overlapping audio without firing onFinished prematurely
    this.stop(false);
    const seqId = this.speakSequenceId;
    this.currentText = cleanText;
    this.currentLang = languageCode;
    if (this.lastAudioUrl) {
      URL.revokeObjectURL(this.lastAudioUrl);
      this.lastAudioUrl = null;
    }

    const lang = getLanguageByCode(languageCode);

    // Attempt Gemini TTS first if supported for this language
    if (lang.capabilities.geminiTtsSupported) {
      try {
        const res = await fetch('/api/assistant/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, languageCode }),
        });

        if (seqId !== this.speakSequenceId) return;

        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64) {
            const bytes = Uint8Array.from(atob(data.audioBase64), (c) => c.charCodeAt(0));
            const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
            const url = URL.createObjectURL(blob);
            this.lastAudioUrl = url;
            this.playAudioUrl(url, seqId);
            return;
          }
        }
      } catch {
        if (seqId !== this.speakSequenceId) return;
        // Fall through to browser speech synthesis gracefully
      }
    }

    if (seqId !== this.speakSequenceId) return;
    this.speakWithBrowserFallback(cleanText, lang.bcp47, seqId);
  }

  private playAudioUrl(url: string, seqId: number): void {
    if (seqId !== this.speakSequenceId) return;
    const audio = new Audio(url);
    this.audioEl = audio;
    this.usingBrowserSpeech = false;
    this.isPausedState = false;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaElementSource(audio);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyser.connect(this.audioCtx.destination);
      this.analyser = analyser;

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!this.audioEl || this.audioEl.paused || this.audioEl.ended || seqId !== this.speakSequenceId) {
          this.onOutputLevel?.(0);
          return;
        }
        analyser.getByteFrequencyData(buffer);
        const avg = buffer.reduce((acc, v) => acc + v, 0) / Math.max(1, buffer.length);
        this.onOutputLevel?.(Math.min(1, avg / 140));
        this.rafId = requestAnimationFrame(tick);
      };
      audio.onplay = () => {
        if (seqId !== this.speakSequenceId) return;
        this.onStateChange?.('speaking');
        this.rafId = requestAnimationFrame(tick);
      };
    } catch {
      audio.onplay = () => {
        if (seqId !== this.speakSequenceId) return;
        this.onStateChange?.('speaking');
      };
    }

    audio.onended = () => {
      if (seqId !== this.speakSequenceId) return;
      this.audioEl = null;
      this.onOutputLevel?.(0);
      this.onStateChange?.('idle');
      this.onFinished?.();
    };
    audio.onerror = () => {
      if (seqId !== this.speakSequenceId) return;
      this.audioEl = null;
      this.onOutputLevel?.(0);
      this.onStateChange?.('idle');
      const lang = getLanguageByCode(this.currentLang);
      this.speakWithBrowserFallback(this.currentText, lang.bcp47, seqId);
    };

    void audio.play().catch(() => {
      if (seqId !== this.speakSequenceId) return;
      const lang = getLanguageByCode(this.currentLang);
      this.speakWithBrowserFallback(this.currentText, lang.bcp47, seqId);
    });
  }

  private speakWithBrowserFallback(text: string, bcp47: string, seqId: number): void {
    if (seqId !== this.speakSequenceId) return;
    if (!('speechSynthesis' in window)) {
      this.onError?.('Voice synthesis is unavailable in this browser; the response is displayed as text.');
      this.onStateChange?.('idle');
      this.onFinished?.();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      v.lang.toLowerCase().startsWith(bcp47.split('-')[0].toLowerCase())
    );
    if (matched) utterance.voice = matched;

    this.usingBrowserSpeech = true;
    this.isPausedState = false;

    let started = false;
    let finished = false;
    let pulsePhase = 0;
    const pulseTick = () => {
      if (!this.usingBrowserSpeech || this.isPausedState || seqId !== this.speakSequenceId) return;
      pulsePhase += 0.14;
      this.onOutputLevel?.(0.35 + Math.sin(pulsePhase) * 0.25);
      this.rafId = requestAnimationFrame(pulseTick);
    };

    const finishBrowserSpeech = () => {
      if (finished || seqId !== this.speakSequenceId) return;
      finished = true;
      this.clearSpeechTimers();
      this.usingBrowserSpeech = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.onOutputLevel?.(0);
      this.onStateChange?.('idle');
      this.onFinished?.();
    };

    utterance.onstart = () => {
      if (seqId !== this.speakSequenceId) return;
      started = true;
      if (this.speechStartWatchdog !== null) {
        window.clearTimeout(this.speechStartWatchdog);
        this.speechStartWatchdog = null;
      }
      this.onStateChange?.('speaking');
      this.rafId = requestAnimationFrame(pulseTick);
      const maxDurationMs = Math.min(90_000, Math.max(8_000, text.length * 110));
      this.speechMaxTimer = window.setTimeout(finishBrowserSpeech, maxDurationMs);
    };
    utterance.onend = finishBrowserSpeech;
    utterance.onerror = finishBrowserSpeech;

    this.speechStartWatchdog = window.setTimeout(() => {
      if (!started && !window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        finishBrowserSpeech();
      }
    }, 1200);

    window.speechSynthesis.speak(utterance);
  }
}

export type VoiceSessionEndReason = 'user' | 'silence_timeout' | 'error';

export class VoiceInputController {
  private recognition: SpeechRecognitionLike | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;

  private sessionActive = false;
  private isPausedByUser = false;
  private isMutedState = false;
  private hasFatalError = false;
  private status: VoiceSessionStatus = 'disconnected';
  private languageCode = 'en';
  private silenceTimeoutSec = DEFAULT_SILENCE_TIMEOUT_SEC;
  private lastSpeechActivityMs = Date.now();

  private utteranceBuffer = '';
  private utteranceCommitTimer: number | null = null;
  private restartRecognitionTimer: number | null = null;
  private silenceWatchdogTimer: number | null = null;

  // MediaRecorder VAD fallback timers
  private speechDetectedInChunk = false;
  private chunkSilenceCommitTimer: number | null = null;
  private chunkMaxRollTimer: number | null = null;
  private highEnergyFrames = 0;

  public onStatusChange?: (status: VoiceSessionStatus) => void;
  public onMuteChange?: (muted: boolean) => void;
  public onInterimTranscript?: (text: string) => void;
  public onFinalTranscript?: (text: string) => void;
  public onInputLevel?: (level: number) => void;
  public onSpeechInterruption?: () => void;
  public onSilenceCountdown?: (remainingSec: number) => void;
  public onError?: (message: string) => void;
  public onSessionEnd?: (reason: VoiceSessionEndReason) => void;

  public isActive(): boolean {
    return this.sessionActive;
  }

  public getStatus(): VoiceSessionStatus {
    return this.status;
  }

  public isPaused(): boolean {
    return this.isPausedByUser;
  }

  public isMuted(): boolean {
    return this.isMutedState;
  }

  public setSilenceTimeoutSec(seconds: number): void {
    this.silenceTimeoutSec = clampSilenceTimeoutSec(seconds);
  }

  public setMuted(muted: boolean): void {
    this.isMutedState = muted;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
    }
    if (muted) {
      this.onInputLevel?.(0);
      this.onInterimTranscript?.('');
      this.highEnergyFrames = 0;
    } else {
      this.lastSpeechActivityMs = Date.now();
    }
    this.onMuteChange?.(muted);
  }

  public setExternalPhase(phase: 'listening' | 'processing' | 'speaking'): void {
    if (!this.sessionActive || this.isPausedByUser || this.hasFatalError) return;

    this.status = phase;
    this.onStatusChange?.(phase);

    if (phase === 'listening') {
      this.lastSpeechActivityMs = Date.now();
      this.highEnergyFrames = 0;
      if (!this.recognition && !this.mediaRecorder) {
        this.startCaptureEngine();
      }
    }
  }

  public async start(languageCode: string, silenceTimeoutSec = DEFAULT_SILENCE_TIMEOUT_SEC): Promise<void> {
    this.languageCode = languageCode;
    this.silenceTimeoutSec = clampSilenceTimeoutSec(silenceTimeoutSec);
    this.hasFatalError = false;
    this.isPausedByUser = false;
    this.utteranceBuffer = '';
    this.highEnergyFrames = 0;

    if (this.sessionActive && this.stream) {
      await this.resume();
      return;
    }

    const acquired = await this.acquireMicStream();
    if (!acquired) return;

    this.sessionActive = true;
    this.lastSpeechActivityMs = Date.now();
    this.status = 'listening';
    this.onStatusChange?.('listening');
    this.onMuteChange?.(this.isMutedState);

    this.startSilenceWatchdog();
    this.startCaptureEngine();
  }

  public pause(): void {
    if (!this.sessionActive || this.isPausedByUser) return;
    this.isPausedByUser = true;
    this.clearCaptureTimers();
    this.flushUtteranceBuffer();
    this.stopCaptureEngineOnly();
    this.status = 'paused';
    this.onInputLevel?.(0);
    this.onInterimTranscript?.('');
    this.onStatusChange?.('paused');
  }

  public async resume(): Promise<void> {
    if (!this.languageCode) return;
    this.hasFatalError = false;
    this.isPausedByUser = false;

    if (!this.stream || this.stream.getAudioTracks().every((t) => t.readyState === 'ended')) {
      const acquired = await this.acquireMicStream();
      if (!acquired) return;
    }

    this.sessionActive = true;
    this.lastSpeechActivityMs = Date.now();
    this.highEnergyFrames = 0;
    this.status = 'listening';
    this.onStatusChange?.('listening');

    if (this.silenceWatchdogTimer === null) {
      this.startSilenceWatchdog();
    }
    this.startCaptureEngine();
  }

  public end(reason: VoiceSessionEndReason = 'user'): void {
    const wasActive = this.sessionActive || this.status !== 'disconnected';
    this.sessionActive = false;
    this.isPausedByUser = false;
    this.hasFatalError = reason === 'error';
    this.utteranceBuffer = '';
    this.clearAllTimers();
    this.stopCaptureEngineOnly();
    this.cleanupStreams();
    this.onInterimTranscript?.('');

    const nextStatus: VoiceSessionStatus = reason === 'error' ? 'error' : 'disconnected';
    this.status = nextStatus;
    this.onStatusChange?.(nextStatus);
    if (wasActive) {
      this.onSessionEnd?.(reason);
    }
  }

  private async acquireMicStream(): Promise<boolean> {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone API unavailable');
      }
      this.cleanupStreams();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.stream.getAudioTracks().forEach((track) => {
        track.enabled = !this.isMutedState;
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const meter = () => {
        if (!this.stream) return;
        if (this.isPausedByUser || this.isMutedState || this.status === 'paused' || this.status === 'disconnected') {
          this.onInputLevel?.(0);
          this.rafId = requestAnimationFrame(meter);
          return;
        }

        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / Math.max(1, data.length);
        const level = Math.min(1, avg / 110);
        this.onInputLevel?.(level);

        // Voice activity updates silence timer and triggers natural barge-in during AI playback
        if (level > 0.14) {
          this.lastSpeechActivityMs = Date.now();
          if (this.status === 'speaking') {
            if (level > 0.24) {
              this.highEnergyFrames += 1;
              if (this.highEnergyFrames >= 4) {
                this.highEnergyFrames = 0;
                this.triggerBargeIn();
              }
            }
          } else if (this.mediaRecorder && this.status === 'listening') {
            this.noteChunkVoiceActivity();
          }
        } else {
          this.highEnergyFrames = Math.max(0, this.highEnergyFrames - 1);
          if (this.mediaRecorder && this.speechDetectedInChunk && this.status === 'listening') {
            this.scheduleChunkSilenceCommit();
          }
        }

        this.rafId = requestAnimationFrame(meter);
      };

      this.rafId = requestAnimationFrame(meter);
      return true;
    } catch {
      this.hasFatalError = true;
      this.sessionActive = false;
      this.status = 'error';
      this.onStatusChange?.('error');
      this.onError?.(
        'Microphone permission was denied or no microphone was found. Check browser permissions and tap Resume, or type below.'
      );
      this.cleanupStreams();
      return false;
    }
  }

  private triggerBargeIn(): void {
    if (!this.sessionActive || this.isPausedByUser || this.isMutedState) return;
    if (this.status !== 'speaking') return;
    this.status = 'listening';
    this.lastSpeechActivityMs = Date.now();
    this.onStatusChange?.('listening');
    this.onSpeechInterruption?.();
  }

  private startSilenceWatchdog(): void {
    if (this.silenceWatchdogTimer !== null) {
      window.clearInterval(this.silenceWatchdogTimer);
    }
    this.silenceWatchdogTimer = window.setInterval(() => {
      if (!this.sessionActive || this.isPausedByUser || this.hasFatalError) return;
      if (this.isMutedState) {
        this.lastSpeechActivityMs = Date.now();
        this.onSilenceCountdown?.(this.silenceTimeoutSec);
        return;
      }
      if (this.status !== 'listening') {
        this.lastSpeechActivityMs = Date.now();
        this.onSilenceCountdown?.(this.silenceTimeoutSec);
        return;
      }
      const now = Date.now();
      const elapsedSec = (now - this.lastSpeechActivityMs) / 1000;
      const remaining = Math.max(0, Math.ceil(this.silenceTimeoutSec - elapsedSec));
      this.onSilenceCountdown?.(remaining);

      if (hasSilenceTimedOut(this.lastSpeechActivityMs, now, this.silenceTimeoutSec, this.status)) {
        this.flushUtteranceBuffer();
        this.end('silence_timeout');
      }
    }, 500);
  }

  private startCaptureEngine(): void {
    if (!this.sessionActive || this.isPausedByUser || this.hasFatalError) return;
    const lang = getLanguageByCode(this.languageCode);
    const RecognitionCtor = getSpeechRecognitionCtor();

    if (RecognitionCtor && lang.capabilities.webSpeechRecognition) {
      this.startSpeechRecognition(RecognitionCtor, lang.bcp47);
      return;
    }

    if (this.stream && typeof MediaRecorder !== 'undefined') {
      this.startMediaRecorderCycle();
    }
  }

  private startSpeechRecognition(RecognitionCtor: SpeechRecognitionCtor, bcp47: string): void {
    this.stopCaptureEngineOnly();
    const rec = new RecognitionCtor();
    rec.lang = bcp47;
    rec.interimResults = true;
    rec.continuous = true;

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      if (!this.sessionActive || this.isPausedByUser || this.isMutedState || this.status === 'paused') {
        return;
      }

      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk = mergeTranscriptSegment(finalChunk, transcript);
        } else {
          interim = mergeTranscriptSegment(interim, transcript);
        }
      }

      const combinedPreview = mergeTranscriptSegment(
        mergeTranscriptSegment(this.utteranceBuffer, finalChunk),
        interim
      );

      if (!combinedPreview) return;

      this.lastSpeechActivityMs = Date.now();

      if (this.status === 'speaking' && combinedPreview.length >= 2) {
        this.triggerBargeIn();
      }

      if (this.status === 'processing') {
        // Ignore recognizer spillover while request is in flight
        return;
      }

      if (finalChunk) {
        this.utteranceBuffer = mergeTranscriptSegment(this.utteranceBuffer, finalChunk);
      }

      this.onInterimTranscript?.(combinedPreview);
      this.scheduleUtteranceCommit();
    };

    rec.onerror = (ev) => {
      if (!this.sessionActive || this.isPausedByUser) return;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        this.onError?.('Microphone access blocked. Please allow microphone permissions and tap Resume.');
        this.end('error');
        return;
      }
      if (ev.error === 'audio-capture') {
        this.onError?.('Microphone connection was lost. Check your device and tap Resume.');
        this.end('error');
        return;
      }
      if (ev.error === 'network') {
        // Switch smoothly to audio recording fallback if speech recognition network fails
        this.recognition = null;
        if (this.stream && typeof MediaRecorder !== 'undefined') {
          this.startMediaRecorderCycle();
          return;
        }
        this.onError?.('Speech network issue detected. Tap Resume to reconnect.');
        this.end('error');
        return;
      }
      // 'no-speech' and 'aborted' are normal in continuous listening — handled cleanly in onend
    };

    rec.onend = () => {
      if (!this.sessionActive || this.isPausedByUser || this.hasFatalError) return;
      if (this.recognition !== rec) return;

      // Keep the microphone continuously open by restarting Web Speech recognition automatically
      if (this.restartRecognitionTimer !== null) {
        window.clearTimeout(this.restartRecognitionTimer);
      }
      this.restartRecognitionTimer = window.setTimeout(() => {
        this.restartRecognitionTimer = null;
        if (this.sessionActive && !this.isPausedByUser && !this.hasFatalError) {
          this.startSpeechRecognition(RecognitionCtor, bcp47);
        }
      }, 150);
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      this.recognition = null;
      if (this.stream && typeof MediaRecorder !== 'undefined') {
        this.startMediaRecorderCycle();
      }
    }
  }

  private scheduleUtteranceCommit(): void {
    if (this.utteranceCommitTimer !== null) {
      window.clearTimeout(this.utteranceCommitTimer);
    }
    this.utteranceCommitTimer = window.setTimeout(() => {
      this.utteranceCommitTimer = null;
      this.flushUtteranceBuffer();
    }, UTTERANCE_PAUSE_MS);
  }

  private flushUtteranceBuffer(): void {
    const finalized = this.utteranceBuffer.trim();
    this.utteranceBuffer = '';
    if (!finalized) return;
    this.onInterimTranscript?.('');
    this.lastSpeechActivityMs = Date.now();
    this.onFinalTranscript?.(finalized);
  }

  private noteChunkVoiceActivity(): void {
    this.speechDetectedInChunk = true;
    if (this.chunkSilenceCommitTimer !== null) {
      window.clearTimeout(this.chunkSilenceCommitTimer);
      this.chunkSilenceCommitTimer = null;
    }
  }

  private scheduleChunkSilenceCommit(): void {
    if (this.chunkSilenceCommitTimer !== null) return;
    this.chunkSilenceCommitTimer = window.setTimeout(() => {
      this.chunkSilenceCommitTimer = null;
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording' && this.speechDetectedInChunk) {
        this.mediaRecorder.stop();
      }
    }, UTTERANCE_PAUSE_MS);
  }

  private startMediaRecorderCycle(): void {
    if (!this.stream || !this.sessionActive || this.isPausedByUser || this.hasFatalError) return;
    if (typeof MediaRecorder === 'undefined') return;

    this.clearChunkTimers();
    this.recordedChunks = [];
    this.speechDetectedInChunk = false;

    const recorder = new MediaRecorder(this.stream);
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.recordedChunks.push(ev.data);
    };

    recorder.onstop = async () => {
      const hadSpeech = this.speechDetectedInChunk;
      const chunks = this.recordedChunks;
      this.recordedChunks = [];
      this.speechDetectedInChunk = false;

      // Immediately spin up next recording chunk if session remains active
      if (this.sessionActive && !this.isPausedByUser && !this.hasFatalError && this.mediaRecorder === recorder) {
        this.mediaRecorder = null;
        this.startMediaRecorderCycle();
      }

      if (!hadSpeech || chunks.length === 0 || this.isMutedState || this.isPausedByUser) {
        return;
      }

      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });
      try {
        const base64 = await blobToBase64(blob);
        const res = await fetch('/api/assistant/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: base64,
            mimeType,
            languageCode: this.languageCode,
          }),
        });
        if (!res.ok) {
          const errBody = (await res.json()) as { message?: string };
          this.onError?.(errBody.message || 'Audio transcription failed. Tap Resume to continue.');
        } else {
          const data = (await res.json()) as { transcript?: string };
          if (data.transcript?.trim()) {
            this.lastSpeechActivityMs = Date.now();
            this.onFinalTranscript?.(data.transcript.trim());
          }
        }
      } catch {
        this.onError?.('Network error while transcribing audio.');
      }
    };

    this.mediaRecorder = recorder;
    recorder.start();

    // Recycle empty silent chunks every 12s so buffers do not grow unbounded
    this.chunkMaxRollTimer = window.setTimeout(() => {
      if (this.mediaRecorder === recorder && recorder.state === 'recording') {
        recorder.stop();
      }
    }, 12_000);
  }

  private clearChunkTimers(): void {
    if (this.chunkSilenceCommitTimer !== null) {
      window.clearTimeout(this.chunkSilenceCommitTimer);
      this.chunkSilenceCommitTimer = null;
    }
    if (this.chunkMaxRollTimer !== null) {
      window.clearTimeout(this.chunkMaxRollTimer);
      this.chunkMaxRollTimer = null;
    }
  }

  private clearCaptureTimers(): void {
    if (this.utteranceCommitTimer !== null) {
      window.clearTimeout(this.utteranceCommitTimer);
      this.utteranceCommitTimer = null;
    }
    if (this.restartRecognitionTimer !== null) {
      window.clearTimeout(this.restartRecognitionTimer);
      this.restartRecognitionTimer = null;
    }
    this.clearChunkTimers();
  }

  private clearAllTimers(): void {
    this.clearCaptureTimers();
    if (this.silenceWatchdogTimer !== null) {
      window.clearInterval(this.silenceWatchdogTimer);
      this.silenceWatchdogTimer = null;
    }
  }

  private stopCaptureEngineOnly(): void {
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    if (this.mediaRecorder) {
      const mr = this.mediaRecorder;
      this.mediaRecorder = null;
      mr.onstop = null;
      if (mr.state !== 'inactive') {
        try {
          mr.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  private cleanupStreams(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.onInputLevel?.(0);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export class GeminiLiveVoiceSession {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private isMutedState = false;

  public onStatus?: (status: 'connecting' | 'live' | 'closed' | 'error', message?: string) => void;
  public onTranscript?: (role: 'user' | 'assistant', text: string) => void;
  public onLevel?: (level: number) => void;

  public setMuted(muted: boolean): void {
    this.isMutedState = muted;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
  }

  public async connect(languageCode: string): Promise<void> {
    this.disconnect();
    this.onStatus?.('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/live?lang=${encodeURIComponent(languageCode)}`);
    this.ws = ws;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.stream.getAudioTracks().forEach((t) => {
        t.enabled = !this.isMutedState;
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.inputCtx = new AudioCtx({ sampleRate: 16000 });
      this.outputCtx = new AudioCtx({ sampleRate: 24000 });
      this.nextStartTime = this.outputCtx.currentTime;

      const source = this.inputCtx.createMediaStreamSource(this.stream);
      const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
      this.processor = processor;
      source.connect(processor);
      processor.connect(this.inputCtx.destination);

      processor.onaudioprocess = (ev) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.isMutedState) return;
        const floatData = ev.inputBuffer.getChannelData(0);
        let peak = 0;
        const int16 = new Int16Array(floatData.length);
        for (let i = 0; i < floatData.length; i++) {
          const clamped = Math.max(-1, Math.min(1, floatData[i]));
          peak = Math.max(peak, Math.abs(clamped));
          int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        }
        this.onLevel?.(Math.min(1, peak * 2));
        const bytes = new Uint8Array(int16.buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        this.ws.send(JSON.stringify({ audio: btoa(binary) }));
      };
    } catch {
      this.onStatus?.('error', 'Microphone permission is required for Live Voice mode.');
      this.disconnect();
      return;
    }

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as {
          ready?: boolean;
          audio?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          interrupted?: boolean;
          error?: string;
        };
        if (msg.ready) this.onStatus?.('live');
        if (msg.inputTranscript) this.onTranscript?.('user', msg.inputTranscript);
        if (msg.outputTranscript) this.onTranscript?.('assistant', msg.outputTranscript);
        if (msg.interrupted) this.clearPlaybackQueue();
        if (msg.audio) this.playPcm24k(msg.audio);
        if (msg.error) this.onStatus?.('error', msg.error);
      } catch {
        // ignore parse issues
      }
    };

    ws.onclose = () => {
      this.onStatus?.('closed');
      this.cleanupMedia();
    };
    ws.onerror = () => {
      this.onStatus?.('error', 'Live Voice connection closed unexpectedly.');
      this.cleanupMedia();
    };
  }

  private playPcm24k(base64: string): void {
    if (!this.outputCtx) return;
    const raw = atob(base64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const samples = bytes.length / 2;
    const audioBuffer = this.outputCtx.createBuffer(1, samples, 24000);
    const channel = audioBuffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      channel[i] = view.getInt16(i * 2, true) / 32768;
    }

    const src = this.outputCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(this.outputCtx.destination);
    const startAt = Math.max(this.outputCtx.currentTime, this.nextStartTime);
    src.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration;
    this.activeSources.push(src);
    src.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== src);
    };
  }

  private clearPlaybackQueue(): void {
    this.activeSources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // ignore
      }
    });
    this.activeSources = [];
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  public disconnect(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.clearPlaybackQueue();
    this.cleanupMedia();
  }

  private cleanupMedia(): void {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
  }
}
