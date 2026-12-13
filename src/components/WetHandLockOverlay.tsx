import React, { useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import type { ThemeConfig } from '../types/paceClock';

interface WetHandLockOverlayProps {
  locked: boolean;
  onUnlock: () => void;
  theme: ThemeConfig;
}

const HOLD_MS = 1400;

export const WetHandLockOverlay: React.FC<WetHandLockOverlayProps> = ({
  locked,
  onUnlock,
  theme,
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [splashHint, setSplashHint] = useState(false);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!holding) {
      cancelAnimationFrame(rafRef.current);
      setProgress(0);
      return;
    }

    const tick = () => {
      if (startRef.current === null) return;
      const elapsed = performance.now() - startRef.current;
      const pct = Math.min(1, elapsed / HOLD_MS);
      setProgress(pct);
      if (pct >= 1) {
        setHolding(false);
        setProgress(0);
        onUnlock();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [holding, onUnlock]);

  if (!locked) return null;

  const startHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    startRef.current = performance.now();
    setHolding(true);
  };

  const stopHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    startRef.current = null;
    setHolding(false);
  };

  const handleScreenTap = () => {
    setSplashHint(true);
    setTimeout(() => setSplashHint(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-end justify-end p-4 sm:p-6 select-none touch-none"
      onClick={handleScreenTap}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Subtle splash hint when screen is tapped while locked */}
      {splashHint && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: `${theme.surface}ee`,
            border: `1px solid ${theme.accent}`,
            color: theme.text,
          }}
        >
          濕手防誤觸已鎖定 · 請長按右下角按鈕解鎖
        </div>
      )}

      {/* Hold-to-unlock poolside button */}
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        className="relative overflow-hidden flex items-center gap-2.5 px-5 py-3.5 rounded-2xl font-bold text-sm shadow-2xl cursor-pointer backdrop-blur-md active:scale-95 transition-transform select-none touch-none"
        style={{
          backgroundColor: theme.surface,
          border: `2px solid ${holding ? '#22c55e' : theme.accent}`,
          color: theme.text,
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        <div
          className="absolute inset-y-0 left-0 pointer-events-none transition-none"
          style={{
            width: `${progress * 100}%`,
            backgroundColor: 'rgba(34, 197, 94, 0.35)',
          }}
        />
        <span className="relative z-10 flex items-center gap-2">
          {holding ? (
            <Unlock className="w-5 h-5 text-emerald-400" />
          ) : (
            <Lock className="w-5 h-5" style={{ color: theme.accent }} />
          )}
          <span>{holding ? '持續按住解鎖…' : '已鎖定 · 長按解鎖'}</span>
        </span>
      </button>
    </div>
  );
};
