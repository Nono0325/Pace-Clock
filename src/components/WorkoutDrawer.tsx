import React, { useState } from 'react';
import {
  Check,
  Copy,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../data/presets';
import {
  formatSecondsCompact,
  getWorkoutTotalDistance,
  getWorkoutTotalDurationMs,
} from '../engine/timerEngine';
import type {
  SegmentCategory,
  ThemeConfig,
  WorkoutPlan,
  WorkoutSegment,
} from '../types/paceClock';

interface WorkoutDrawerProps {
  open: boolean;
  onClose: () => void;
  workouts: WorkoutPlan[];
  activeWorkoutId: string;
  onSelectWorkout: (plan: WorkoutPlan) => void;
  onSaveWorkout: (plan: WorkoutPlan) => void;
  onDeleteWorkout: (id: string) => void;
  theme: ThemeConfig;
}

function createEmptyWorkout(): WorkoutPlan {
  return {
    id: `custom-${Date.now()}`,
    name: '自訂游泳課表',
    description: '自訂熱身、主課表與緩和段落',
    prepSec: 5,
    isPreset: false,
    segments: [
      {
        id: `seg-${Date.now()}-1`,
        label: '輕鬆熱身',
        category: 'warmup',
        reps: 1,
        intervalSec: 180,
        distance: 200,
      },
      {
        id: `seg-${Date.now()}-2`,
        label: '主課表 100m 包乾',
        category: 'main',
        reps: 6,
        intervalSec: 105,
        distance: 100,
      },
      {
        id: `seg-${Date.now()}-3`,
        label: '放鬆緩和',
        category: 'cooldown',
        reps: 1,
        intervalSec: 180,
        distance: 150,
      },
    ],
  };
}

export const WorkoutDrawer: React.FC<WorkoutDrawerProps> = ({
  open,
  onClose,
  workouts,
  activeWorkoutId,
  onSelectWorkout,
  onSaveWorkout,
  onDeleteWorkout,
  theme,
}) => {
  const [editing, setEditing] = useState<WorkoutPlan | null>(null);

  if (!open) return null;

  const startDuplicateOrEdit = (plan: WorkoutPlan, asCopy: boolean) => {
    const cloned: WorkoutPlan = {
      ...plan,
      id: asCopy || plan.isPreset ? `custom-${Date.now()}` : plan.id,
      name: asCopy || plan.isPreset ? `${plan.name}（自訂）` : plan.name,
      isPreset: false,
      segments: plan.segments.map((s, idx) => ({ ...s, id: `seg-${Date.now()}-${idx}` })),
    };
    setEditing(cloned);
  };

  const updateSegment = (segId: string, patch: Partial<WorkoutSegment>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      segments: editing.segments.map((s) => (s.id === segId ? { ...s, ...patch } : s)),
    });
  };

  const addSegment = (category: SegmentCategory) => {
    if (!editing) return;
    const defaults: Record<SegmentCategory, Omit<WorkoutSegment, 'id'>> = {
      warmup: { label: '熱身慢游', category: 'warmup', reps: 1, intervalSec: 180, distance: 200 },
      main: { label: '主課表包乾', category: 'main', reps: 4, intervalSec: 90, distance: 100 },
      rest: { label: '組間休息', category: 'rest', reps: 1, intervalSec: 60 },
      cooldown: { label: '緩和恢復', category: 'cooldown', reps: 1, intervalSec: 180, distance: 150 },
    };
    setEditing({
      ...editing,
      segments: [...editing.segments, { id: `seg-${Date.now()}`, ...defaults[category] }],
    });
  };

  const removeSegment = (segId: string) => {
    if (!editing || editing.segments.length <= 1) return;
    setEditing({
      ...editing,
      segments: editing.segments.filter((s) => s.id !== segId),
    });
  };

  const handleSave = () => {
    if (!editing) return;
    const cleaned: WorkoutPlan = {
      ...editing,
      name: editing.name.trim() || '未命名課表',
      segments: editing.segments.map((s) => ({
        ...s,
        reps: Math.max(1, s.reps),
        intervalSec: Math.max(5, s.intervalSec),
      })),
    };
    onSaveWorkout(cleaned);
    onSelectWorkout(cleaned);
    setEditing(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full flex flex-col shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.surface,
          borderLeft: `1px solid ${theme.border}`,
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b shrink-0"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2.5">
            <ListChecks className="w-5 h-5" style={{ color: theme.accent }} />
            <h2 className="text-lg font-bold">
              {editing ? '編輯訓練課表' : '訓練課表庫（Workout Builder）'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(createEmptyWorkout())}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer active:scale-95"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.isLight ? '#ffffff' : '#050507',
                }}
              >
                <Plus className="w-4 h-4" />
                新建課表
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                onClose();
              }}
              className="p-2 rounded-xl cursor-pointer"
              style={{ backgroundColor: theme.bg, color: theme.muted }}
              aria-label="關閉"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {editing ? (
            <div className="space-y-4">
              {/* Name & Prep */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1" style={{ color: theme.muted }}>
                    課表名稱
                  </label>
                  <input
                    type="text"
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-sm font-semibold outline-none"
                    style={{
                      backgroundColor: theme.bg,
                      border: `1px solid ${theme.border}`,
                      color: theme.text,
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: theme.muted }}>
                    預備倒數（秒）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={editing.prepSec}
                    onChange={(e) =>
                      setEditing({ ...editing, prepSec: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 rounded-xl text-sm font-bold font-clock-sport outline-none"
                    style={{
                      backgroundColor: theme.bg,
                      border: `1px solid ${theme.border}`,
                      color: theme.text,
                    }}
                  />
                </div>
              </div>

              {/* Segments */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: theme.muted }}>
                    訓練段落（共 {editing.segments.length} 段 ·{' '}
                    {formatSecondsCompact(getWorkoutTotalDurationMs(editing) / 1000)} ·{' '}
                    {getWorkoutTotalDistance(editing)}m）
                  </span>
                </div>

                {editing.segments.map((seg, idx) => {
                  const mins = Math.floor(seg.intervalSec / 60);
                  const secs = seg.intervalSec % 60;
                  return (
                    <div
                      key={seg.id}
                      className="rounded-xl p-3 space-y-2.5"
                      style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-black w-5 text-center"
                          style={{ color: theme.muted }}
                        >
                          {idx + 1}
                        </span>
                        <select
                          value={seg.category}
                          onChange={(e) =>
                            updateSegment(seg.id, { category: e.target.value as SegmentCategory })
                          }
                          className="px-2 py-1 rounded-lg text-xs font-bold outline-none"
                          style={{
                            backgroundColor: theme.surface,
                            border: `1px solid ${theme.border}`,
                            color: theme.text,
                          }}
                        >
                          <option value="warmup">熱身</option>
                          <option value="main">主課表</option>
                          <option value="rest">休息</option>
                          <option value="cooldown">緩和</option>
                        </select>
                        <input
                          type="text"
                          value={seg.label}
                          onChange={(e) => updateSegment(seg.id, { label: e.target.value })}
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg text-sm font-semibold outline-none"
                          style={{
                            backgroundColor: theme.surface,
                            border: `1px solid ${theme.border}`,
                            color: theme.text,
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removeSegment(seg.id)}
                          disabled={editing.segments.length <= 1}
                          className="p-1.5 rounded-lg opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                          style={{ color: '#ef4444' }}
                          aria-label="刪除段落"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-xs">
                        <div>
                          <label className="block mb-1" style={{ color: theme.muted }}>
                            趟數
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={seg.reps}
                            onChange={(e) =>
                              updateSegment(seg.id, {
                                reps: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg font-bold font-clock-sport outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.text,
                            }}
                          />
                        </div>

                        <div>
                          <label className="block mb-1" style={{ color: theme.muted }}>
                            包乾（分）
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={59}
                            value={mins}
                            onChange={(e) => {
                              const nextM = Math.max(0, Number(e.target.value) || 0);
                              updateSegment(seg.id, {
                                intervalSec: Math.max(5, nextM * 60 + secs),
                              });
                            }}
                            className="w-full px-2 py-1.5 rounded-lg font-bold font-clock-sport outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.text,
                            }}
                          />
                        </div>

                        <div>
                          <label className="block mb-1" style={{ color: theme.muted }}>
                            包乾（秒）
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={59}
                            value={secs}
                            onChange={(e) => {
                              const nextS = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                              updateSegment(seg.id, {
                                intervalSec: Math.max(5, mins * 60 + nextS),
                              });
                            }}
                            className="w-full px-2 py-1.5 rounded-lg font-bold font-clock-sport outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.text,
                            }}
                          />
                        </div>

                        <div>
                          <label className="block mb-1" style={{ color: theme.muted }}>
                            距離（m）
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={25}
                            value={seg.distance ?? 0}
                            disabled={seg.category === 'rest'}
                            onChange={(e) =>
                              updateSegment(seg.id, {
                                distance: Math.max(0, Number(e.target.value) || 0) || undefined,
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg font-bold font-clock-sport outline-none disabled:opacity-40"
                            style={{
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.text,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Add Segment Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                {(['warmup', 'main', 'rest', 'cooldown'] as SegmentCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => addSegment(cat)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: CATEGORY_META[cat].badgeBg,
                      color: CATEGORY_META[cat].badgeText,
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新增{CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            workouts.map((plan) => {
              const isSelected = plan.id === activeWorkoutId;
              const totalSec = getWorkoutTotalDurationMs(plan) / 1000;
              const totalDist = getWorkoutTotalDistance(plan);
              return (
                <div
                  key={plan.id}
                  className="rounded-2xl p-4 transition-colors"
                  style={{
                    backgroundColor: theme.bg,
                    border: `1.5px solid ${isSelected ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base">{plan.name}</h3>
                        {plan.isPreset ? (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: theme.surface,
                              color: theme.muted,
                              border: `1px solid ${theme.border}`,
                            }}
                          >
                            內建範本
                          </span>
                        ) : (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: `${theme.accent}22`, color: theme.accent }}
                          >
                            自訂課表
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1" style={{ color: theme.muted }}>
                        {totalDist > 0 ? `總距離 ${totalDist}m · ` : ''}
                        總時間 {formatSecondsCompact(totalSec)} · 共 {plan.segments.length} 段
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWorkout(plan);
                        onClose();
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black shrink-0 cursor-pointer active:scale-95"
                      style={{
                        backgroundColor: isSelected ? '#22c55e' : theme.accent,
                        color: theme.isLight ? '#ffffff' : '#050507',
                      }}
                    >
                      {isSelected ? <Check className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {isSelected ? '使用中' : '載入'}
                    </button>
                  </div>

                  {/* Segment Pills */}
                  <div className="flex flex-wrap gap-1.5 my-2.5">
                    {plan.segments.map((seg) => (
                      <span
                        key={seg.id}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                        style={{
                          backgroundColor: CATEGORY_META[seg.category].badgeBg,
                          color: CATEGORY_META[seg.category].badgeText,
                        }}
                      >
                        {seg.reps > 1 ? `${seg.reps}×` : ''}
                        {seg.distance ? `${seg.distance}m` : seg.label} @{' '}
                        {formatSecondsCompact(seg.intervalSec)}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
                    {!plan.isPreset && (
                      <button
                        type="button"
                        onClick={() => startDuplicateOrEdit(plan, false)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ color: theme.muted }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        編輯
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startDuplicateOrEdit(plan, true)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      複製微調
                    </button>
                    {!plan.isPreset && (
                      <button
                        type="button"
                        onClick={() => onDeleteWorkout(plan.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ color: '#ef4444' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        刪除
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer when editing */}
        {editing && (
          <div
            className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t shrink-0"
            style={{ borderColor: theme.border }}
          >
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: theme.bg,
                border: `1px solid ${theme.border}`,
                color: theme.text,
              }}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-sm font-black cursor-pointer active:scale-95"
              style={{
                backgroundColor: theme.accent,
                color: theme.isLight ? '#ffffff' : '#050507',
              }}
            >
              儲存並載入課表
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
