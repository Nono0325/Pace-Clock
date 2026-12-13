import React from 'react';
import { Minus, Plus, X, Zap } from 'lucide-react';
import { QUICK_INTERVAL_PRESETS } from '../data/presets';
import { formatSecondsCompact } from '../engine/timerEngine';
import type { ThemeConfig } from '../types/paceClock';
import type { QuickIntervalConfig } from '../utils/storage';

interface QuickIntervalModalProps {
  open: boolean;
  onClose: () => void;
  config: QuickIntervalConfig;
  onChange: (next: QuickIntervalConfig) => void;
  countDirection: 'down' | 'up';
  onCountDirectionChange: (dir: 'down' | 'up') => void;
  theme: ThemeConfig;
}

export const QuickIntervalModal: React.FC<QuickIntervalModalProps> = ({
  open,
  onClose,
  config,
  onChange,
  countDirection,
  onCountDirectionChange,
  theme,
}) => {
  if (!open) return null;

  const totalSec = config.reps * config.intervalSec;
  const totalDist = config.distance > 0 ? config.reps * config.distance : 0;

  const adjustInterval = (delta: number) => {
    onChange({ ...config, intervalSec: Math.max(5, Math.min(3600, config.intervalSec + delta)) });
  };

  const adjustReps = (delta: number) => {
    onChange({ ...config, reps: Math.max(1, Math.min(200, config.reps + delta)) });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5" style={{ color: theme.accent }} />
            <h2 className="text-lg font-bold">快速包乾 / 間歇設定</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:opacity-80 cursor-pointer"
            style={{ backgroundColor: theme.bg, color: theme.muted }}
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Banner */}
        <div
          className="rounded-xl p-3.5 mb-5 flex items-center justify-between"
          style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
        >
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.muted }}>
              目前包乾設定
            </div>
            <div className="text-xl font-black font-clock-sport mt-0.5">
              {config.reps} 趟 × {config.distance > 0 ? `${config.distance}m ` : ''}@{' '}
              <span style={{ color: theme.accent }}>
                {formatSecondsCompact(config.intervalSec)}
              </span>
            </div>
          </div>
          <div className="text-right text-xs font-semibold" style={{ color: theme.muted }}>
            <div>總時間 {formatSecondsCompact(totalSec)}</div>
            {totalDist > 0 && <div>總距離 {totalDist}m</div>}
          </div>
        </div>

        {/* Reps & Interval Controls */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
          >
            <div className="text-xs font-semibold mb-2" style={{ color: theme.muted }}>
              趟數（Reps）
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => adjustReps(-1)}
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold cursor-pointer active:scale-95"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-2xl font-black font-clock-sport">{config.reps}</span>
              <button
                type="button"
                onClick={() => adjustReps(1)}
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold cursor-pointer active:scale-95"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
          >
            <div className="text-xs font-semibold mb-2" style={{ color: theme.muted }}>
              每趟包乾（±5 秒）
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => adjustInterval(-5)}
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold cursor-pointer active:scale-95"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Minus className="w-4 h-4" />
              </button>
              <span
                className="text-2xl font-black font-clock-sport"
                style={{ color: theme.accent }}
              >
                {formatSecondsCompact(config.intervalSec)}
              </span>
              <button
                type="button"
                onClick={() => adjustInterval(5)}
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold cursor-pointer active:scale-95"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Common Pool Send-Off Shortcuts */}
        <div className="mb-4">
          <div className="text-xs font-semibold mb-2" style={{ color: theme.muted }}>
            常用泳池包乾快捷
          </div>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_INTERVAL_PRESETS.map((preset) => {
              const selected = config.intervalSec === preset.sec;
              return (
                <button
                  key={preset.sec}
                  type="button"
                  onClick={() => onChange({ ...config, intervalSec: preset.sec })}
                  className="py-2 rounded-xl text-sm font-bold font-clock-sport cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: selected ? theme.accent : theme.bg,
                    color: selected ? (theme.isLight ? '#ffffff' : '#050507') : theme.text,
                    border: `1px solid ${selected ? theme.accent : theme.border}`,
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Distance & Prep & Count Direction */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div>
            <div className="text-xs font-semibold mb-1.5" style={{ color: theme.muted }}>
              單趟距離（選填）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 50, 100, 200].map((d) => {
                const active = config.distance === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChange({ ...config, distance: d })}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.bg,
                      color: active ? (theme.isLight ? '#ffffff' : '#050507') : theme.text,
                      border: `1px solid ${active ? theme.accent : theme.border}`,
                    }}
                  >
                    {d === 0 ? '不限' : `${d}m`}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold mb-1.5" style={{ color: theme.muted }}>
              起跳預備倒數
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 3, 5, 10].map((s) => {
                const active = config.prepSec === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChange({ ...config, prepSec: s })}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.bg,
                      color: active ? (theme.isLight ? '#ffffff' : '#050507') : theme.text,
                      border: `1px solid ${active ? theme.accent : theme.border}`,
                    }}
                  >
                    {s === 0 ? '無' : `${s}s`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCountDirectionChange('down')}
              className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: countDirection === 'down' ? theme.accent : theme.bg,
                color:
                  countDirection === 'down'
                    ? theme.isLight
                      ? '#ffffff'
                      : '#050507'
                    : theme.muted,
                border: `1px solid ${theme.border}`,
              }}
            >
              倒數顯示
            </button>
            <button
              type="button"
              onClick={() => onCountDirectionChange('up')}
              className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: countDirection === 'up' ? theme.accent : theme.bg,
                color:
                  countDirection === 'up'
                    ? theme.isLight
                      ? '#ffffff'
                      : '#050507'
                    : theme.muted,
                border: `1px solid ${theme.border}`,
              }}
            >
              正數顯示
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-black cursor-pointer active:scale-95"
            style={{
              backgroundColor: theme.accent,
              color: theme.isLight ? '#ffffff' : '#050507',
            }}
          >
            套用設定
          </button>
        </div>
      </div>
    </div>
  );
};
