import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Minus, Plus, X } from 'lucide-react';
import { calculateSwimSplits, formatSecondsCompact } from '../engine/timerEngine';
import type { PoolUnit, ThemeConfig } from '../types/paceClock';

interface PaceCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  onApplyToInterval: (distance: number, intervalSec: number) => void;
  theme: ThemeConfig;
}

const PACE_PRESETS = [
  { label: '1:15', sec: 75 },
  { label: '1:30', sec: 90 },
  { label: '1:45', sec: 105 },
  { label: '2:00', sec: 120 },
  { label: '2:15', sec: 135 },
];

export const PaceCalculatorModal: React.FC<PaceCalculatorModalProps> = ({
  open,
  onClose,
  onApplyToInterval,
  theme,
}) => {
  const [poolUnit, setPoolUnit] = useState<PoolUnit>('25m');
  const [pacePer100Sec, setPacePer100Sec] = useState(100); // 1:40 / 100m
  const [restPer100Sec, setRestPer100Sec] = useState(15);

  const splits = useMemo(
    () => calculateSwimSplits(pacePer100Sec, poolUnit, restPer100Sec),
    [pacePer100Sec, poolUnit, restPer100Sec]
  );

  if (!open) return null;

  const speedMps = (100 / pacePer100Sec).toFixed(2);
  const unitSuffix = poolUnit === '25yd' ? '100yd' : '100m';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl p-5 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5" style={{ color: theme.accent }} />
            <h2 className="text-lg font-bold">泳池配速與過點換算器</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer"
            style={{ backgroundColor: theme.bg, color: theme.muted }}
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 shrink-0">
          {/* Pool Length */}
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
          >
            <div className="text-xs font-semibold mb-2" style={{ color: theme.muted }}>
              泳池規格
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['25m', '50m', '25yd'] as PoolUnit[]).map((u) => {
                const active = poolUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setPoolUnit(u)}
                    className="py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.surface,
                      color: active ? (theme.isLight ? '#ffffff' : '#050507') : theme.text,
                      border: `1px solid ${active ? theme.accent : theme.border}`,
                    }}
                  >
                    {u}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target 100m Pace */}
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
          >
            <div className="text-xs font-semibold mb-1.5" style={{ color: theme.muted }}>
              目標配速（每 {unitSuffix}）
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPacePer100Sec((p) => Math.max(45, p - 2))}
                className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="text-center">
                <div className="text-xl font-black font-clock-sport" style={{ color: theme.accent }}>
                  {formatSecondsCompact(pacePer100Sec)}
                </div>
                <div className="text-[10px]" style={{ color: theme.muted }}>
                  {speedMps} {poolUnit === '25yd' ? 'yd/s' : 'm/s'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPacePer100Sec((p) => Math.min(300, p + 2))}
                className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Rest buffer */}
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
          >
            <div className="text-xs font-semibold mb-2" style={{ color: theme.muted }}>
              每百米休息緩衝
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[5, 10, 15, 20].map((r) => {
                const active = restPer100Sec === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRestPer100Sec(r)}
                    className="py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.surface,
                      color: active ? (theme.isLight ? '#ffffff' : '#050507') : theme.text,
                      border: `1px solid ${active ? theme.accent : theme.border}`,
                    }}
                  >
                    {r}s
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quick Pace Chips */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 shrink-0">
          <span className="text-xs font-semibold mr-1" style={{ color: theme.muted }}>
            快速配速：
          </span>
          {PACE_PRESETS.map((p) => (
            <button
              key={p.sec}
              type="button"
              onClick={() => setPacePer100Sec(p.sec)}
              className="px-2.5 py-1 rounded-lg text-xs font-bold font-clock-sport cursor-pointer"
              style={{
                backgroundColor: pacePer100Sec === p.sec ? theme.accent : theme.bg,
                color:
                  pacePer100Sec === p.sec
                    ? theme.isLight
                      ? '#ffffff'
                      : '#050507'
                    : theme.text,
                border: `1px solid ${theme.border}`,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Splits Table */}
        <div
          className="flex-1 overflow-y-auto rounded-xl border"
          style={{ borderColor: theme.border, backgroundColor: theme.bg }}
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="text-xs border-b"
                style={{ borderColor: theme.border, color: theme.muted }}
              >
                <th className="py-2.5 px-3 font-bold">距離</th>
                <th className="py-2.5 px-3 font-bold">目標過點</th>
                <th className="py-2.5 px-3 font-bold">建議包乾（5秒取整）</th>
                <th className="py-2.5 px-3 text-right font-bold">套用</th>
              </tr>
            </thead>
            <tbody>
              {splits.map((row) => (
                <tr
                  key={row.distance}
                  className="border-b last:border-b-0"
                  style={{ borderColor: theme.border }}
                >
                  <td className="py-2.5 px-3 font-bold">
                    {row.distance}
                    {row.unitLabel}
                  </td>
                  <td className="py-2.5 px-3 font-clock-sport font-bold">{row.formatted}</td>
                  <td
                    className="py-2.5 px-3 font-clock-sport font-black"
                    style={{ color: theme.accent }}
                  >
                    @{row.suggestedSendOffFormatted}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyToInterval(row.distance, row.suggestedSendOffSec);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer active:scale-95"
                      style={{
                        backgroundColor: theme.surface,
                        border: `1px solid ${theme.border}`,
                        color: theme.text,
                      }}
                    >
                      送至包乾
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
