import React, { useEffect, useRef, useState } from 'react';

export const CustomCursor: React.FC<{
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ pointerRef }) => {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isTouch || reduced) {
      setEnabled(false);
      return;
    }
    setEnabled(true);

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let curX = targetX;
    let curY = targetY;
    let mode: 'default' | 'view' | 'link' = 'default';
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -(e.clientY / window.innerHeight) * 2 + 1;

      const el = e.target as HTMLElement | null;
      const cursorTarget = el?.closest('[data-cursor]') as HTMLElement | null;
      const interactive = el?.closest('a, button, input, select, textarea') as HTMLElement | null;

      if (cursorTarget?.dataset.cursor === 'view') {
        mode = 'view';
      } else if (interactive) {
        mode = 'link';
      } else {
        mode = 'default';
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });

    const loop = () => {
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;

      if (ringRef.current) {
        const scale = mode === 'view' ? 2.6 : mode === 'link' ? 1.55 : 1;
        ringRef.current.style.transform = `translate3d(${curX}px, ${curY}px, 0) translate(-50%, -50%) scale(${scale})`;
        ringRef.current.style.backgroundColor =
          mode === 'view' ? 'rgba(244, 240, 232, 0.94)' : 'transparent';
        ringRef.current.style.borderColor =
          mode === 'link' ? 'rgba(244, 240, 232, 0.9)' : 'rgba(244, 240, 232, 0.45)';
      }

      if (labelRef.current) {
        labelRef.current.style.opacity = mode === 'view' ? '1' : '0';
      }

      if (spotlightRef.current) {
        spotlightRef.current.style.background = `radial-gradient(520px circle at ${curX}px ${curY}px, rgba(244, 240, 232, 0.055), transparent 72%)`;
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
    };
  }, [pointerRef]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={spotlightRef}
        className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300"
      />
      <div
        ref={ringRef}
        className="pointer-events-none fixed top-0 left-0 z-[90] w-8 h-8 rounded-full border border-[#F4F0E8]/45 flex items-center justify-center transition-[background-color,border-color] duration-200 will-change-transform"
      >
        <span
          ref={labelRef}
          className="text-[4.5px] font-semibold tracking-[0.18em] text-[#080808] uppercase opacity-0 transition-opacity duration-150"
        >
          VIEW
        </span>
      </div>
    </>
  );
};
