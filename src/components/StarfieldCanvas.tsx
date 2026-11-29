import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  z: number;
  r: number;
  alpha: number;
  isGold: boolean;
  speed: number;
  twinklePhase: number;
}

interface StarfieldCanvasProps {
  reducedMotion?: boolean;
}

export function StarfieldCanvas({ reducedMotion = false }: StarfieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const isLowPerf = cores <= 2 || window.innerWidth < 640;
    const starCount = prefersReduced ? 120 : isLowPerf ? 260 : 520;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const stars: Star[] = Array.from({ length: starCount }, (_, i) => {
      const isGold = i % 7 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z: 0.2 + Math.random() * 0.8,
        r: isGold ? 1.1 + Math.random() * 1.2 : 0.6 + Math.random() * 0.8,
        alpha: 0.28 + Math.random() * 0.62,
        isGold,
        speed: (0.04 + Math.random() * 0.1) * (isGold ? 1.2 : 1),
        twinklePhase: Math.random() * Math.PI * 2,
      };
    });

    let cachedGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.3,
      10,
      width * 0.5,
      height * 0.3,
      Math.max(width, height) * 0.55
    );
    cachedGrad.addColorStop(0, 'rgba(212, 175, 55, 0.075)');
    cachedGrad.addColorStop(0.5, 'rgba(156, 122, 47, 0.025)');
    cachedGrad.addColorStop(1, 'rgba(6, 6, 8, 0)');

    let scrollOffset = window.scrollY || 0;
    const onScroll = () => {
      scrollOffset = window.scrollY || 0;
    };
    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      cachedGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.3,
        10,
        width * 0.5,
        height * 0.3,
        Math.max(width, height) * 0.55
      );
      cachedGrad.addColorStop(0, 'rgba(212, 175, 55, 0.075)');
      cachedGrad.addColorStop(0.5, 'rgba(156, 122, 47, 0.025)');
      cachedGrad.addColorStop(1, 'rgba(6, 6, 8, 0)');
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let time = 0;
    let lastDraw = 0;

    const drawFrame = (now = 0) => {
      if (!prefersReduced && now - lastDraw < 32) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastDraw = now;
      ctx.clearRect(0, 0, width, height);

      ctx.fillStyle = cachedGrad;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!prefersReduced) {
          s.y -= s.speed * s.z;
          if (s.y < -10) {
            s.y = height + 10;
            s.x = Math.random() * width;
          }
        }

        const parallaxY = (s.y - scrollOffset * 0.06 * s.z) % (height + 20);
        const drawY = parallaxY < -10 ? parallaxY + height + 20 : parallaxY;
        const twinkle = prefersReduced
          ? 1
          : 0.75 + 0.25 * Math.sin(time * 0.002 + s.twinklePhase);

        if (s.isGold) {
          ctx.beginPath();
          ctx.arc(s.x, drawY, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(232, 201, 117, ${(s.alpha * twinkle).toFixed(3)})`;
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(245, 240, 230, ${(s.alpha * 0.65 * twinkle).toFixed(3)})`;
          ctx.fillRect(s.x, drawY, s.r * 1.4, s.r * 1.4);
        }
      }

      if (!prefersReduced) {
        time += 32;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="starfield-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
