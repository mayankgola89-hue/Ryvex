import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../utils/audio';

interface CinematicIntroProps {
  onComplete: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  onComplete,
  soundOn,
  onToggleSound,
}) => {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const start = performance.now();
    const duration = 1650;
    let raf = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(step);
      } else {
        setExiting(true);
        setTimeout(onComplete, 550);
      }
    };
    raf = requestAnimationFrame(step);

    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  // Subtle 2D dust particles on intro canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const dots = Array.from({ length: 45 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -Math.random() * 0.35 - 0.08,
      r: Math.random() * 1.4 + 0.5,
      a: Math.random() * 0.35 + 0.1,
    }));

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < 0) d.y = canvas.height;
        if (d.x < 0) d.x = canvas.width;
        if (d.x > canvas.width) d.x = 0;
        ctx.fillStyle = `rgba(244, 240, 232, ${d.a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#080808] flex flex-col items-center justify-center transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="overflow-hidden">
          <h1 className="font-display text-6xl sm:text-8xl tracking-[0.3em] text-[#F4F0E8] font-semibold pl-[0.3em]">
            RYVEX
          </h1>
        </div>
        <p className="mt-4 text-xs tracking-[0.32em] text-[#B9B9B9] uppercase">
          Not Just Fashion. It&apos;s An Identity.
        </p>

        <div className="mt-12 w-56 sm:w-72">
          <div className="h-px w-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#F4F0E8] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] font-mono-spec text-[#777777]">
            <span>LOADING ATELIER</span>
            <span>{progress}%</span>
          </div>
        </div>

        <div className="mt-10 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
              soundEngine.playClick();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 text-xs tracking-wider uppercase text-[#B9B9B9] hover:text-[#F4F0E8] hover:border-white/40 transition-colors"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundOn ? 'Sound Active' : 'Enable Sound'}
          </button>

          <button
            type="button"
            onClick={() => {
              setExiting(true);
              setTimeout(onComplete, 300);
            }}
            className="px-4 py-2 text-xs tracking-wider uppercase text-[#777777] hover:text-[#F4F0E8] transition-colors"
          >
            Enter Store
          </button>
        </div>
      </div>
    </div>
  );
};
