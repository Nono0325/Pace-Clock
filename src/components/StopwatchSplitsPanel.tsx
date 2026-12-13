import React, { useState } from 'react';
import { Check, Copy, Flag, Trash2 } from 'lucide-react';
import { formatClockMs } from '../engine/timerEngine';
import type { SplitRecord, ThemeConfig } from '../types/paceClock';

interface StopwatchSplitsPanelProps {
  splits: SplitRecord[];
  onClearSplits: () => void;
  theme: ThemeConfig;
}

export const StopwatchSplitsPanel: React.FC<StopwatchSplitsPanelProps> = ({
  splits,
  onClearSplits,
  theme,
}) => {
  const [copied, setCopied] = useState(false);

  if (splits.length === 0) {
    return (
      <div
        className="w-full max-w-xl mx-auto px-4 py-2.5 rounded-xl text-center text-xs sm:text-sm font-medium"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          color: theme.muted,
        }}
      >
        開始計時後點擊下方「計圈 / 分段」按鈕記錄每趟成績
      </div>
    );
  }

  const bestLapMs = Math.min(...splits.map((s) => s.lapMs));
  const avgLapMs = splits.reduce((acc, s) => acc + s.lapMs, 0) / splits.length;

  const handleCopyCsv = async () => {
    const header = '趟次,單趟時間,累計時間';
    const rows = splits.map(
      (s) =>
        `#${s.lapNumber},${formatClockMs(s.lapMs, { showTenths: true }).full},${
          formatClockMs(s.cumulativeMs, { showTenths: true }).full
        }`
    );
    try {
      await navigator.clipboard.writeText([header, ...rows].join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="w-full max-w-2xl mx-auto rounded-2xl overflow-hidden flex flex-col max-h-[26vh]"
      style={{
        backgroundColor: theme.surface,
        border: `1px solid ${theme.border}`,
      }}
    >
      <div
        className="flex items-center justify-between px-3.5 py-2 border-b text-xs font-bold shrink-0"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1" style={{ color: theme.text }}>
            <Flag className="w-3.5 h-3.5" style={{ color: theme.accent }} />
            共 {splits.length} 圈
          </span>
          <span>
            最快{' '}
            <strong className="font-clock-sport" style={{ color: '#22c55e' }}>
              {formatClockMs(bestLapMs, { showTenths: true }).full}
            </strong>
          </span>
          <span>
            平均{' '}
            <strong className="font-clock-sport" style={{ color: theme.text }}>
              {formatClockMs(avgLapMs, { showTenths: true }).full}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyCsv}
            className="flex items-center gap-1 px-2 py-1 rounded-lg cursor-pointer"
            style={{ backgroundColor: theme.bg, color: theme.text }}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '已複製' : '複製成績'}
          </button>
          <button
            type="button"
            onClick={onClearSplits}
            className="p-1 rounded-lg cursor-pointer"
            style={{ color: '#ef4444' }}
            aria-label="清除分段"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-y-auto divide-y text-xs sm:text-sm" style={{ borderColor: theme.border }}>
        {[...splits].reverse().map((s) => {
          const isBest = s.lapMs === bestLapMs && splits.length > 1;
          return (
            <div
              key={s.lapNumber}
              className="flex items-center justify-between px-4 py-1.5"
              style={{ borderColor: theme.border }}
            >
              <span className="font-bold w-16" style={{ color: theme.muted }}>
                Lap #{s.lapNumber}
              </span>
              <span
                className="font-clock-sport font-black"
                style={{ color: isBest ? '#22c55e' : theme.accent }}
              >
                {formatClockMs(s.lapMs, { showTenths: true }).full}
              </span>
              <span className="font-clock-sport font-semibold" style={{ color: theme.muted }}>
                {formatClockMs(s.cumulativeMs, { showTenths: true }).full}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
