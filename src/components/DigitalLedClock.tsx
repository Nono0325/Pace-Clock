import React from 'react';
import { formatClockMs } from '../engine/timerEngine';
import type { ThemeConfig } from '../types/paceClock';

interface DigitalLedClockProps {
  /** Milliseconds to display */
  displayMs: number;
  theme: ThemeConfig;
  showTenths?: boolean;
  wrap60?: boolean;
  ceilSeconds?: boolean;
  /** Optional 0..1 progress bar for current interval/rep */
  repProgress?: number;
  /** Whether bar shrinks (countdown) or grows (countup) */
  repCountdown?: boolean;
  /** Highlight alert state (e.g. 3-2-1 countdown or prep) */
  alertPhase?: 'none' | 'prep' | 'countdown' | 'finished';
  /** Optional label shown right above the huge digits */
  topBadge?: string;
  /** Optional caption shown below the huge digits */
  subCaption?: string;
}

export const DigitalLedClock: React.FC<DigitalLedClockProps> = ({
  displayMs,
  theme,
  showTenths = false,
  wrap60 = false,
  ceilSeconds = false,
  repProgress,
  repCountdown = false,
  alertPhase = 'none',
  topBadge,
  subCaption,
}) => {
  const formatted = formatClockMs(displayMs, { showTenths, wrap60, ceilSeconds });

  const digitColor =
    alertPhase === 'countdown' || alertPhase === 'prep'
      ? theme.secondary
      : alertPhase === 'finished'
        ? '#22c55e'
        : theme.accent;

  const digitShadow =
    alertPhase === 'countdown' || alertPhase === 'prep'
      ? theme.isLight
        ? 'none'
        : `0 0 24px ${theme.secondary}88`
      : theme.glow;

  const hasHours = formatted.hours > 0;

  // Maximized poolside viewport-filling scale (readable from 25m–50m away)
  const mainFontSize = hasHours
    ? 'clamp(3.8rem, 14.5vw, 13.5rem)'
    : wrap60
      ? 'clamp(6.5rem, 28vw, 24rem)'
      : 'clamp(5.2rem, 22vw, 19rem)';

  const tenthsFontSize = 'clamp(2.6rem, 8.5vw, 8rem)';

  const ghostTemplate = formatted.main.replace(/[0-9]/g, '8');

  const barRatio =
    repProgress !== undefined
      ? repCountdown
        ? Math.max(0, Math.min(1, 1 - repProgress))
        : Math.max(0, Math.min(1, repProgress))
      : undefined;

  return (
    <div className="flex flex-col items-center justify-center w-full select-none px-2">
      {topBadge && (
        <div
          className="mb-3 px-4 py-1.5 rounded-full text-xs sm:text-sm md:text-base font-bold uppercase tracking-[0.18em] text-center"
          style={{
            backgroundColor: theme.surface,
            border: `1px solid ${theme.border}`,
            color:
              alertPhase === 'countdown' || alertPhase === 'prep'
                ? theme.secondary
                : theme.muted,
          }}
        >
          {topBadge}
        </div>
      )}

      <div
        className={`relative flex items-baseline justify-center leading-none tracking-tight ${
          theme.isLed ? 'font-clock-led font-bold' : 'font-clock-sport font-black'
        } ${alertPhase === 'countdown' ? 'animate-countdown-pulse' : ''}`}
      >
        {/* Subtle unlit LED 88:88 matrix ghost for authentic poolside scoreboard look */}
        {theme.isLed && (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-baseline justify-center pointer-events-none"
            style={{
              fontSize: mainFontSize,
              color: theme.accent,
              opacity: 0.06,
            }}
          >
            <span>{ghostTemplate}</span>
            {showTenths && <span style={{ fontSize: tenthsFontSize }}>.8</span>}
          </span>
        )}

        <span
          style={{
            fontSize: mainFontSize,
            color: digitColor,
            textShadow: digitShadow,
          }}
        >
          {formatted.main}
        </span>

        {showTenths && (
          <span
            className="ml-1 opacity-90"
            style={{
              fontSize: tenthsFontSize,
              color: digitColor,
              textShadow: digitShadow,
            }}
          >
            {formatted.tenthsStr}
          </span>
        )}
      </div>

      {/* Optional High-Contrast Rep Progress Bar */}
      {barRatio !== undefined && (
        <div
          className="mt-4 w-full max-w-2xl h-3 sm:h-3.5 rounded-full overflow-hidden"
          style={{
            backgroundColor: theme.surface,
            border: `1px solid ${theme.border}`,
          }}
          role="progressbar"
          aria-valuenow={Math.round(barRatio * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-all duration-100"
            style={{
              width: `${barRatio * 100}%`,
              backgroundColor: digitColor,
              boxShadow: theme.isLed ? `0 0 12px ${digitColor}` : undefined,
            }}
          />
        </div>
      )}

      {subCaption && (
        <div
          className="mt-3 sm:mt-4 text-sm sm:text-base md:text-xl font-semibold tracking-wide text-center max-w-3xl"
          style={{ color: theme.muted }}
        >
          {subCaption}
        </div>
      )}
    </div>
  );
};
