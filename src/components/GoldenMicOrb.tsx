import { useEffect, useRef } from 'react';
import { AlertCircle, Mic, MicOff, Pause, Volume2 } from 'lucide-react';
import type { VoiceSessionStatus } from '../core/voiceSession';

export type AssistantOrbState = 'idle' | 'listening' | 'processing' | 'responding';

interface GoldenMicOrbProps {
  status: VoiceSessionStatus;
  isMuted?: boolean;
  inputLevel: number;
  outputLevel: number;
  statusLabel: string;
  reducedMotion?: boolean;
  compact?: boolean;
  onToggleMic: () => void;
  disabled?: boolean;
}

interface Particle {
  angle: number;
  baseRadius: number;
  speed: number;
  size: number;
  alpha: number;
  rayIndex: number;
}

function mapStatusToOrbState(status: VoiceSessionStatus, isMuted: boolean): AssistantOrbState {
  if (status === 'listening') return isMuted ? 'idle' : 'listening';
  if (status === 'processing') return 'processing';
  if (status === 'speaking') return 'responding';
  return 'idle';
}

export function GoldenMicOrb({
  status,
  isMuted = false,
  inputLevel,
  outputLevel,
  statusLabel,
  reducedMotion = false,
  compact = false,
  onToggleMic,
  disabled = false,
}: GoldenMicOrbProps) {
  const orbState = mapStatusToOrbState(status, isMuted);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AssistantOrbState>(orbState);
  const inputRef = useRef<number>(inputLevel);
  const outputRef = useRef<number>(outputLevel);

  stateRef.current = orbState;
  inputRef.current = inputLevel;
  outputRef.current = outputLevel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = compact ? 220 : 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const scaleFactor = size / 340;
    const rayCount = 36;
    const particleCount = reducedMotion ? 32 : 88;

    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => ({
      angle: (i / particleCount) * Math.PI * 2,
      baseRadius: (72 + (i % 5) * 14) * scaleFactor,
      speed: 0.008 + (i % 4) * 0.004,
      size: 1.2 + (i % 3) * 0.65,
      alpha: 0.45 + (i % 5) * 0.1,
      rayIndex: i % rayCount,
    }));

    let rayWeight = 1;
    let orbitWeight = 0;
    let tightOrbitWeight = 0;
    let pulseWeight = 0;
    let tick = 0;
    let rafId = 0;

    const render = () => {
      ctx.clearRect(0, 0, size, size);

      const cur = stateRef.current;
      const targetRay = cur === 'idle' ? 1 : 0;
      const targetOrbit = cur === 'listening' ? 1 : 0;
      const targetTight = cur === 'processing' ? 1 : 0;
      const targetPulse = cur === 'responding' ? 1 : 0;

      const lerpSpeed = reducedMotion ? 0.25 : 0.065;
      rayWeight += (targetRay - rayWeight) * lerpSpeed;
      orbitWeight += (targetOrbit - orbitWeight) * lerpSpeed;
      tightOrbitWeight += (targetTight - tightOrbitWeight) * lerpSpeed;
      pulseWeight += (targetPulse - pulseWeight) * lerpSpeed;

      const audioReactive = Math.max(inputRef.current * orbitWeight, outputRef.current * pulseWeight);

      const glowRadius =
        (112 + audioReactive * 32 + pulseWeight * Math.sin(tick * 0.08) * 10) * scaleFactor;
      const glow = ctx.createRadialGradient(cx, cy, 20 * scaleFactor, cx, cy, glowRadius);
      glow.addColorStop(
        0,
        `rgba(242, 215, 133, ${0.22 + tightOrbitWeight * 0.14 + audioReactive * 0.22})`
      );
      glow.addColorStop(0.55, `rgba(212, 175, 55, ${0.08 + orbitWeight * 0.08})`);
      glow.addColorStop(1, 'rgba(6, 6, 8, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      if (rayWeight > 0.02) {
        for (let i = 0; i < rayCount; i++) {
          const baseAngle = (i / rayCount) * Math.PI * 2 + (reducedMotion ? 0 : tick * 0.0022);
          const innerR = 60 * scaleFactor;
          const outerR =
            (86 +
              Math.sin(tick * 0.025 + i * 0.7) * (reducedMotion ? 0 : 12) +
              (i % 3 === 0 ? 15 : 0)) *
            scaleFactor;

          const x1 = cx + Math.cos(baseAngle) * innerR;
          const y1 = cy + Math.sin(baseAngle) * innerR;
          const x2 = cx + Math.cos(baseAngle) * outerR;
          const y2 = cy + Math.sin(baseAngle) * outerR;

          const rayGrad = ctx.createLinearGradient(x1, y1, x2, y2);
          rayGrad.addColorStop(0, `rgba(245, 222, 147, ${(0.55 * rayWeight).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');

          ctx.strokeStyle = rayGrad;
          ctx.lineWidth = i % 2 === 0 ? 1.35 : 0.85;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      if (pulseWeight > 0.03) {
        for (let w = 0; w < 3; w++) {
          const wavePhase = (tick * 0.02 + w * 0.33) % 1;
          const waveR = (60 + wavePhase * (76 + outputRef.current * 24)) * scaleFactor;
          const waveAlpha = (1 - wavePhase) * 0.38 * pulseWeight;
          ctx.strokeStyle = `rgba(242, 215, 133, ${waveAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          const speedMult =
            1 +
            orbitWeight * (1.8 + inputRef.current * 2.2) +
            tightOrbitWeight * 2.4 +
            pulseWeight * 0.8;
          p.angle += p.speed * speedMult;
        }

        const idleR = (74 + (p.rayIndex % 4) * 10) * scaleFactor;
        const listenR =
          p.baseRadius + (22 + inputRef.current * 38 * Math.sin(tick * 0.1 + i)) * scaleFactor;
        const processR = (76 + Math.sin(tick * 0.06 + i * 0.4) * 6) * scaleFactor;
        const respondR =
          (82 + (i % 3) * 13 + outputRef.current * 26 * Math.cos(tick * 0.12 + i)) * scaleFactor;

        const radius =
          idleR * rayWeight +
          listenR * orbitWeight +
          processR * tightOrbitWeight +
          respondR * pulseWeight;

        const px = cx + Math.cos(p.angle) * radius;
        const py = cy + Math.sin(p.angle) * radius;
        const pSize = p.size * (0.75 + (1 - rayWeight) * 0.45 + audioReactive * 0.5);
        const pAlpha = p.alpha * (0.35 * rayWeight + 0.95 * (1 - rayWeight));

        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 228, 162, ${Math.min(1, pAlpha).toFixed(3)})`;
        ctx.fill();
      }

      tick += 1;
      if (!reducedMotion || Math.abs(rayWeight - targetRay) > 0.01) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [orbState, reducedMotion, compact]);

  const isListening = status === 'listening';
  const isSpeaking = status === 'speaking';
  const isProcessing = status === 'processing';
  const isPaused = status === 'paused';
  const isError = status === 'error';

  const statusToneClass = isError
    ? 'text-red-300'
    : isPaused
      ? 'text-amber-300'
      : isListening && isMuted
        ? 'text-[#C7C1B5]'
        : 'text-[#E8C975]';

  const ariaLabel = isSpeaking
    ? 'Interrupt AI and speak'
    : isPaused || isError
      ? 'Resume continuous listening'
      : isListening
        ? 'Microphone active'
        : 'Start continuous voice conversation';

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div
        className={`relative flex items-center justify-center ${
          compact ? 'h-[190px] w-[190px]' : 'h-[240px] w-[240px] sm:h-[290px] sm:w-[290px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          data-testid="golden-mic-canvas"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        <button
          type="button"
          onClick={onToggleMic}
          disabled={disabled || isProcessing}
          aria-label={ariaLabel}
          aria-pressed={isListening}
          className={`group relative z-10 flex items-center justify-center rounded-full border transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-[#F2D785] ${
            compact ? 'h-24 w-24' : 'h-28 w-28 sm:h-32 sm:w-32'
          } ${
            isListening && !isMuted
              ? 'scale-105 border-[#F5DE93] bg-[radial-gradient(circle_at_30%_30%,#382C11_0%,#12100B_75%)] shadow-[0_0_48px_rgba(212,175,55,0.45)]'
              : isError
                ? 'border-red-400/70 bg-[radial-gradient(circle_at_30%_30%,#2A1214_0%,#0B0B0F_80%)] shadow-[0_0_28px_rgba(248,113,113,0.22)]'
                : isProcessing
                  ? 'border-[#D4AF37]/60 bg-[radial-gradient(circle_at_30%_30%,#272010_0%,#0E0D0B_80%)] shadow-[0_0_32px_rgba(212,175,55,0.25)]'
                  : 'border-[#D4AF37]/50 bg-[radial-gradient(circle_at_30%_30%,#231C0D_0%,#0B0B0F_80%)] shadow-[0_0_30px_rgba(212,175,55,0.2)] hover:scale-[1.03] hover:border-[#F2D785]'
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <span className="pointer-events-none absolute inset-2 rounded-full border border-[#D4AF37]/25" />
          {isError ? (
            <AlertCircle className="h-8 w-8 text-red-300" />
          ) : isPaused ? (
            <Pause className="h-8 w-8 text-amber-300" />
          ) : isListening && isMuted ? (
            <MicOff className="h-8 w-8 text-[#C7C1B5]" />
          ) : isSpeaking ? (
            <Volume2 className="h-9 w-9 text-[#F2D785] transition-transform group-hover:scale-105" />
          ) : (
            <Mic className="h-9 w-9 text-[#E8C975] transition-transform group-hover:scale-105" />
          )}
        </button>
      </div>

      <p
        aria-live="polite"
        className={`mt-1 max-w-xs text-center text-sm font-medium ${statusToneClass}`}
      >
        {statusLabel}
      </p>
    </div>
  );
}
