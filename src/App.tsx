import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Clock,
  Flag,
  Gauge,
  ListChecks,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { DigitalLedClock } from './components/DigitalLedClock';
import { PaceCalculatorModal } from './components/PaceCalculatorModal';
import { QuickIntervalModal } from './components/QuickIntervalModal';
import { SettingsModal } from './components/SettingsModal';
import { StopwatchSplitsPanel } from './components/StopwatchSplitsPanel';
import { WetHandLockOverlay } from './components/WetHandLockOverlay';
import { WorkoutDrawer } from './components/WorkoutDrawer';
import { CATEGORY_META, PRESET_WORKOUTS, THEME_ORDER, THEMES } from './data/presets';
import { audioEngine } from './engine/audioEngine';
import {
  computeWorkoutProgress,
  formatSecondsCompact,
  getWorkoutTotalDistance,
} from './engine/timerEngine';
import { useFullscreen } from './hooks/useFullscreen';
import { useMonotonicTimer } from './hooks/useMonotonicTimer';
import { useWakeLock } from './hooks/useWakeLock';
import type { AppTab, SplitRecord, UserPreferences, WorkoutPlan } from './types/paceClock';
import {
  getAllWorkouts,
  loadCustomWorkouts,
  loadPreferences,
  loadQuickInterval,
  saveCustomWorkouts,
  savePreferences,
  saveQuickInterval,
  type QuickIntervalConfig,
} from './utils/storage';

export function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(loadPreferences);
  const [activeTab, setActiveTab] = useState<AppTab>('clock');

  // Quick Interval state
  const [quickInterval, setQuickInterval] = useState<QuickIntervalConfig>(loadQuickInterval);
  const [intervalModalOpen, setIntervalModalOpen] = useState(false);

  // Workout Builder & Runner state
  const [customWorkouts, setCustomWorkouts] = useState<WorkoutPlan[]>(loadCustomWorkouts);
  const allWorkouts = useMemo(() => getAllWorkouts(customWorkouts), [customWorkouts]);
  const [activeWorkoutId, setActiveWorkoutId] = useState<string>(
    () => allWorkouts[0]?.id ?? PRESET_WORKOUTS[0].id
  );
  const [workoutDrawerOpen, setWorkoutDrawerOpen] = useState(false);

  // Calculator & Settings modals
  const [calcOpen, setCalcOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Wet-hand poolside lock
  const [screenLocked, setScreenLocked] = useState(false);

  // Stopwatch splits
  const [splits, setSplits] = useState<SplitRecord[]>([]);

  // Visual flash overlay state
  const [flashState, setFlashState] = useState<{ color: string; key: number } | null>(null);

  const theme = THEMES[prefs.theme] ?? THEMES['led-red'];

  // Persist prefs & quick interval
  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const updateQuickInterval = useCallback((next: QuickIntervalConfig) => {
    setQuickInterval(next);
    saveQuickInterval(next);
  }, []);

  // Active monotonic timer (wallSync only applies in free clock tab)
  const isWallSync = activeTab === 'clock' && prefs.wallSyncMode;
  const timer = useMonotonicTimer({ wallSync: isWallSync });

  // Screen Wake Lock & Fullscreen
  const { supported: wakeLockSupported, active: wakeLockActive } = useWakeLock(
    prefs.wakeLockEnabled && (timer.running || activeTab === 'clock')
  );
  const { supported: fsSupported, isFullscreen, toggleFullscreen } = useFullscreen();

  // Keep meta theme-color in sync for PWA status bar
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme.bg);
    }
  }, [theme.bg]);

  // Build effective WorkoutPlan for either Quick Interval or Workout Runner
  const quickIntervalPlan: WorkoutPlan = useMemo(
    () => ({
      id: 'quick-interval-runtime',
      name: `${quickInterval.reps} × ${quickInterval.distance ? `${quickInterval.distance}m ` : ''}快速包乾`,
      description: '',
      prepSec: quickInterval.prepSec,
      segments: [
        {
          id: 'quick-seg',
          label: quickInterval.distance ? `${quickInterval.distance}m 包乾` : '間歇包乾',
          category: 'main',
          reps: quickInterval.reps,
          intervalSec: quickInterval.intervalSec,
          distance: quickInterval.distance || undefined,
        },
      ],
    }),
    [quickInterval]
  );

  const selectedWorkout = useMemo(
    () => allWorkouts.find((w) => w.id === activeWorkoutId) ?? allWorkouts[0],
    [allWorkouts, activeWorkoutId]
  );

  const isStructuredMode = activeTab === 'interval' || activeTab === 'workout';
  const activePlan = activeTab === 'interval' ? quickIntervalPlan : selectedWorkout;

  const progress = useMemo(() => {
    if (!isStructuredMode || !activePlan) return null;
    return computeWorkoutProgress(
      activePlan,
      timer.elapsedMs,
      timer.hasStarted,
      prefs.countdownLeadSec
    );
  }, [isStructuredMode, activePlan, timer.elapsedMs, timer.hasStarted, prefs.countdownLeadSec]);

  // Trigger poolside audio & visual flash cues cleanly at exact monotonic boundaries
  const prevCueKeyRef = useRef<string>('ready');
  const prevCountdownRef = useRef<number | null>(null);

  const triggerFlash = useCallback(
    (color: string) => {
      if (!prefs.flashEnabled) return;
      setFlashState({ color, key: Date.now() + Math.random() });
    },
    [prefs.flashEnabled]
  );

  useEffect(() => {
    if (!isStructuredMode || !progress) {
      prevCueKeyRef.current = 'ready';
      prevCountdownRef.current = null;
      return;
    }

    if (!timer.running) {
      prevCueKeyRef.current = progress.cueKey;
      prevCountdownRef.current = progress.countdownSec;
      return;
    }

    // Countdown 3-2-1 pip
    if (progress.countdownSec !== null && progress.countdownSec !== prevCountdownRef.current) {
      if (prefs.soundEnabled) {
        audioEngine.playCountdown(prefs.soundProfile);
      }
      triggerFlash(theme.countdownFlash);
    }
    prevCountdownRef.current = progress.countdownSec;

    // New rep / segment GO or Finished
    if (progress.cueKey !== prevCueKeyRef.current) {
      if (progress.phase === 'active') {
        if (prefs.soundEnabled) {
          audioEngine.playGo(prefs.soundProfile);
        }
        triggerFlash(theme.goFlash);
      } else if (progress.phase === 'finished') {
        if (prefs.soundEnabled) {
          audioEngine.playFinish();
        }
        triggerFlash(theme.goFlash);
        timer.pause();
      }
      prevCueKeyRef.current = progress.cueKey;
    }
  }, [
    isStructuredMode,
    progress,
    timer,
    prefs.soundEnabled,
    prefs.soundProfile,
    theme.countdownFlash,
    theme.goFlash,
    triggerFlash,
  ]);

  // One-click theme cycle
  const cycleTheme = useCallback(() => {
    const idx = THEME_ORDER.indexOf(prefs.theme);
    const nextTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    updatePrefs({ theme: nextTheme });
  }, [prefs.theme, updatePrefs]);

  // Tab switch handler
  const switchTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'calculator') {
        setCalcOpen(true);
        return;
      }
      if (tab !== activeTab) {
        timer.reset();
        setSplits([]);
        setActiveTab(tab);
      }
    },
    [activeTab, timer]
  );

  // Start/Pause with audio unlock
  const handleTogglePlay = useCallback(() => {
    audioEngine.unlock();
    if (isStructuredMode && progress?.phase === 'finished') {
      timer.reset();
      setTimeout(() => timer.start(), 0);
      return;
    }
    timer.toggle();
  }, [isStructuredMode, progress?.phase, timer]);

  const handleReset = useCallback(() => {
    timer.reset();
    setSplits([]);
  }, [timer]);

  // Record stopwatch lap
  const handleRecordLap = useCallback(() => {
    if (!timer.hasStarted && !timer.running) return;
    audioEngine.unlock();
    if (prefs.soundEnabled) {
      audioEngine.playLapClick();
    }
    setSplits((prev) => {
      const lastCum = prev.length > 0 ? prev[prev.length - 1].cumulativeMs : 0;
      const cum = timer.elapsedMs;
      const lapMs = Math.max(0, cum - lastCum);
      return [...prev, { lapNumber: prev.length + 1, lapMs, cumulativeMs: cum }];
    });
  }, [prefs.soundEnabled, timer.elapsedMs, timer.hasStarted, timer.running]);

  // Skip to next segment in Workout mode
  const handleSkipSegment = useCallback(() => {
    if (!isStructuredMode || !activePlan || !progress) return;
    audioEngine.unlock();
    const prepMs = activePlan.prepSec * 1000;
    if (progress.phase === 'prep' || progress.phase === 'ready') {
      timer.jumpToMs(prepMs);
      return;
    }
    let accMs = prepMs;
    for (let i = 0; i <= progress.segmentIndex && i < activePlan.segments.length; i++) {
      accMs += activePlan.segments[i].reps * activePlan.segments[i].intervalSec * 1000;
    }
    timer.jumpToMs(accMs);
  }, [activePlan, isStructuredMode, progress, timer]);

  // Workout CRUD handlers
  const handleSaveWorkout = useCallback((plan: WorkoutPlan) => {
    setCustomWorkouts((prev) => {
      const exists = prev.some((w) => w.id === plan.id);
      const next = exists ? prev.map((w) => (w.id === plan.id ? plan : w)) : [plan, ...prev];
      saveCustomWorkouts(next);
      return next;
    });
  }, []);

  const handleDeleteWorkout = useCallback(
    (id: string) => {
      setCustomWorkouts((prev) => {
        const next = prev.filter((w) => w.id !== id);
        saveCustomWorkouts(next);
        return next;
      });
      if (activeWorkoutId === id) {
        setActiveWorkoutId(PRESET_WORKOUTS[0].id);
      }
    },
    [activeWorkoutId]
  );

  const handleSelectWorkout = useCallback(
    (plan: WorkoutPlan) => {
      setActiveWorkoutId(plan.id);
      timer.reset();
      setActiveTab('workout');
    },
    [timer]
  );

  // Apply pace calculator recommendation straight into Quick Interval
  const handleApplyCalculator = useCallback(
    (distance: number, intervalSec: number) => {
      updateQuickInterval({
        ...quickInterval,
        distance,
        intervalSec,
      });
      timer.reset();
      setActiveTab('interval');
    },
    [quickInterval, timer, updateQuickInterval]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screenLocked || intervalModalOpen || workoutDrawerOpen || calcOpen || settingsOpen) {
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!isWallSync) handleTogglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        if (!isWallSync) handleReset();
      } else if (e.key.toLowerCase() === 'l' && activeTab === 'stopwatch') {
        handleRecordLap();
      } else if (e.key.toLowerCase() === 't') {
        cycleTheme();
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    calcOpen,
    cycleTheme,
    handleRecordLap,
    handleReset,
    handleTogglePlay,
    intervalModalOpen,
    isWallSync,
    screenLocked,
    settingsOpen,
    toggleFullscreen,
    workoutDrawerOpen,
  ]);

  // Compute display values for the giant central DigitalLedClock
  let digitalMs = timer.elapsedMs;
  let ceilSeconds = false;
  let repProgress: number | undefined = undefined;
  let repCountdown = false;
  let alertPhase: 'none' | 'prep' | 'countdown' | 'finished' = 'none';
  let topBadge: string | undefined = undefined;
  let subCaption: string | undefined = undefined;

  if (activeTab === 'clock') {
    topBadge = isWallSync ? '即時系統同步 · 游泳電子計時鐘' : '自由游泳配速鐘';
    subCaption = prefs.wrap60Seconds
      ? '60 秒單圈模式（:00–:59）· 適合依固定秒數出發'
      : '高對比遠距計時 · 單調時鐘零漂移';
  } else if (activeTab === 'stopwatch') {
    topBadge = '分段碼表（STOPWATCH）';
    if (splits.length > 0) {
      const lastLap = splits[splits.length - 1];
      subCaption = `上一圈 #${lastLap.lapNumber} · ${formatSecondsCompact(lastLap.lapMs / 1000)}`;
    } else {
      subCaption = '精準單調計時 · 點擊下方「計圈 / 分段」記錄每趟成績';
    }
  } else if (isStructuredMode && progress && activePlan) {
    if (progress.phase === 'ready') {
      digitalMs = progress.repDurationMs;
      ceilSeconds = true;
      repProgress = 0;
      topBadge =
        activeTab === 'interval'
          ? `準備包乾 · ${quickInterval.reps} 趟 @ ${formatSecondsCompact(quickInterval.intervalSec)}`
          : `準備課表 · ${activePlan.name}`;
      subCaption = progress.segment
        ? `首段：${progress.segment.label}（${progress.segment.reps} × ${
            progress.segment.distance ? `${progress.segment.distance}m ` : ''
          }@ ${formatSecondsCompact(progress.segment.intervalSec)}）`
        : undefined;
    } else if (progress.phase === 'prep') {
      digitalMs = progress.prepRemainingMs;
      ceilSeconds = true;
      alertPhase = 'prep';
      repProgress = 1 - progress.prepRemainingMs / Math.max(1000, activePlan.prepSec * 1000);
      topBadge = '預備起跳 · GET READY';
      subCaption = progress.segment ? `即將開始：${progress.segment.label}` : undefined;
    } else if (progress.phase === 'finished') {
      digitalMs = progress.totalDurationMs;
      alertPhase = 'finished';
      repProgress = 1;
      topBadge = '訓練完成 · WORKOUT COMPLETE';
      const dist = getWorkoutTotalDistance(activePlan);
      subCaption = `總訓練時間 ${formatSecondsCompact(progress.totalDurationMs / 1000)}${
        dist > 0 ? ` · 總游距 ${dist}m` : ''
      }`;
    } else {
      const isDown = prefs.countDirection === 'down';
      digitalMs = isDown ? progress.repRemainingMs : progress.repElapsedMs;
      ceilSeconds = isDown;
      repProgress = progress.repProgress;
      repCountdown = isDown;
      alertPhase = progress.countdownSec !== null ? 'countdown' : 'none';

      const seg = progress.segment;
      const catLabel = seg ? CATEGORY_META[seg.category].label : '';
      topBadge = seg
        ? `${catLabel} · 第 ${progress.currentRep} / ${progress.totalRepsInSegment} 趟 · ${seg.label}`
        : undefined;

      const nextText = progress.nextSegment
        ? `下一段：${progress.nextSegment.label}（${progress.nextSegment.reps}×@${formatSecondsCompact(
            progress.nextSegment.intervalSec
          )}）`
        : '最後段落 · 加油完賽！';
      subCaption = `包乾 ${formatSecondsCompact(
        seg?.intervalSec ?? 0
      )} · 總剩餘 ${formatSecondsCompact(progress.totalRemainingMs / 1000)} · ${nextText}`;
    }
  }

  return (
    <div
      className="relative flex flex-col w-full h-full overflow-hidden transition-colors duration-300"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Full-Screen Poolside Border Flash (3-2-1 Amber / GO Green) */}
      {flashState && (
        <div
          key={flashState.key}
          className="fixed inset-0 z-30 pointer-events-none animate-poolside-flash"
          style={{
            boxShadow: `inset 0 0 0 18px ${flashState.color}, inset 0 0 110px ${flashState.color}`,
          }}
        />
      )}

      {/* Top Navigation & Poolside Toolbar */}
      <header
        className={`relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b transition-opacity duration-200 ${
          screenLocked
            ? 'opacity-0 pointer-events-none'
            : timer.running
              ? 'opacity-80 hover:opacity-100'
              : 'opacity-100'
        }`}
        style={{
          backgroundColor: `${theme.surface}d8`,
          borderColor: theme.border,
          backdropFilter: 'blur(12px)',
        }}
      >
        {/* Brand + Mode Tabs */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
          <div
            className="hidden md:flex items-center gap-2 pr-2 mr-1 border-r"
            style={{ borderColor: theme.border }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: theme.accent, boxShadow: theme.glow }}
            />
            <span className="font-black text-sm tracking-wide whitespace-nowrap">SwimPace Pro</span>
          </div>

          {[
            { id: 'clock' as AppTab, label: '計時鐘', icon: Clock },
            { id: 'interval' as AppTab, label: '快速包乾', icon: Zap },
            { id: 'workout' as AppTab, label: '訓練課表', icon: ListChecks },
            { id: 'stopwatch' as AppTab, label: '分段碼表', icon: Timer },
            { id: 'calculator' as AppTab, label: '配速換算', icon: Calculator },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-all active:scale-95"
                style={{
                  backgroundColor: active ? theme.accent : 'transparent',
                  color: active ? (theme.isLight ? '#ffffff' : '#050507') : theme.muted,
                }}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Quick Controls: One-Click Theme + Sound + Fullscreen + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* One-Click Theme Switcher */}
          <button
            type="button"
            onClick={cycleTheme}
            title={`一鍵切換主題（目前：${theme.name}，快捷鍵 T）`}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer active:scale-95"
            style={{
              backgroundColor: theme.bg,
              border: `1px solid ${theme.border}`,
              color: theme.text,
            }}
          >
            <Palette className="w-3.5 h-3.5" style={{ color: theme.accent }} />
            <span>{theme.shortName}</span>
          </button>

          {/* Audio Toggle */}
          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              updatePrefs({ soundEnabled: !prefs.soundEnabled });
            }}
            title={prefs.soundEnabled ? '提示音開啟' : '靜音'}
            className="p-2 rounded-xl cursor-pointer active:scale-95"
            style={{
              backgroundColor: theme.bg,
              border: `1px solid ${theme.border}`,
              color: prefs.soundEnabled ? theme.accent : theme.muted,
            }}
            aria-label="切換音效"
          >
            {prefs.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Toggle */}
          {fsSupported && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title="全螢幕（快捷鍵 F）"
              className="hidden sm:flex p-2 rounded-xl cursor-pointer active:scale-95"
              style={{
                backgroundColor: theme.bg,
                border: `1px solid ${theme.border}`,
                color: theme.muted,
              }}
              aria-label="全螢幕"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}

          {/* Settings */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="設定"
            className="p-2 rounded-xl cursor-pointer active:scale-95"
            style={{
              backgroundColor: theme.bg,
              border: `1px solid ${theme.border}`,
              color: theme.muted,
            }}
            aria-label="設定"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Viewport-Filling Digital Clock Arena */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-6 py-2 sm:py-3 gap-2">
        {/* Structured Workout Overall Progress Bar */}
        {isStructuredMode && progress && activePlan && (
          <div className="w-full max-w-4xl flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-xs font-bold px-1">
              <div className="flex items-center gap-2 min-w-0">
                {progress.segment && (
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-black shrink-0"
                    style={{
                      backgroundColor: CATEGORY_META[progress.segment.category].badgeBg,
                      color: CATEGORY_META[progress.segment.category].badgeText,
                    }}
                  >
                    {CATEGORY_META[progress.segment.category].label}
                  </span>
                )}
                <span className="truncate">{activePlan.name}</span>
              </div>
              <div
                className="flex items-center gap-2 shrink-0 font-clock-sport"
                style={{ color: theme.muted }}
              >
                <span>總進度 {Math.round(progress.overallProgress * 100)}%</span>
                {wakeLockActive && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                    恆亮中
                  </span>
                )}
              </div>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: theme.surface }}
            >
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.min(100, progress.overallProgress * 100)}%`,
                  backgroundColor: progress.phase === 'finished' ? '#22c55e' : theme.accent,
                }}
              />
            </div>
          </div>
        )}

        {/* Giant Central Digital LED Pace Clock */}
        <div className="flex-1 min-h-0 w-full flex items-center justify-center">
          <DigitalLedClock
            displayMs={digitalMs}
            theme={theme}
            showTenths={activeTab === 'stopwatch' ? true : prefs.showTenths}
            wrap60={activeTab === 'clock' && prefs.wrap60Seconds}
            ceilSeconds={ceilSeconds}
            repProgress={repProgress}
            repCountdown={repCountdown}
            alertPhase={alertPhase}
            topBadge={topBadge}
            subCaption={subCaption}
          />
        </div>

        {/* Stopwatch Splits Strip */}
        {activeTab === 'stopwatch' && (
          <StopwatchSplitsPanel
            splits={splits}
            onClearSplits={() => setSplits([])}
            theme={theme}
          />
        )}
      </main>

      {/* Bottom Poolside Touch Control Bar (Oversized Buttons for Wet Hands) */}
      <footer
        className={`relative z-20 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-3 border-t shrink-0 transition-opacity duration-200 ${
          screenLocked ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{
          backgroundColor: `${theme.surface}e6`,
          borderColor: theme.border,
          backdropFilter: 'blur(12px)',
        }}
      >
        {/* Left Mode-Specific Action */}
        <div className="flex items-center gap-2">
          {activeTab === 'clock' && (
            <button
              type="button"
              onClick={() => updatePrefs({ wallSyncMode: !prefs.wallSyncMode })}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
              style={{
                backgroundColor: prefs.wallSyncMode ? `${theme.accent}22` : theme.bg,
                border: `1.5px solid ${prefs.wallSyncMode ? theme.accent : theme.border}`,
                color: prefs.wallSyncMode ? theme.accent : theme.text,
              }}
            >
              <Gauge className="w-4 h-4" />
              <span className="hidden sm:inline">
                {prefs.wallSyncMode ? '同步時鐘中' : '同步即時時間'}
              </span>
              <span className="sm:hidden">{prefs.wallSyncMode ? '同步中' : '同步'}</span>
            </button>
          )}

          {activeTab === 'interval' && (
            <button
              type="button"
              onClick={() => setIntervalModalOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
              style={{
                backgroundColor: theme.bg,
                border: `1.5px solid ${theme.border}`,
                color: theme.text,
              }}
            >
              <SlidersHorizontal className="w-4 h-4" style={{ color: theme.accent }} />
              <span>
                {quickInterval.reps}×@{formatSecondsCompact(quickInterval.intervalSec)}
              </span>
            </button>
          )}

          {activeTab === 'workout' && (
            <button
              type="button"
              onClick={() => setWorkoutDrawerOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
              style={{
                backgroundColor: theme.bg,
                border: `1.5px solid ${theme.border}`,
                color: theme.text,
              }}
            >
              <ListChecks className="w-4 h-4" style={{ color: theme.accent }} />
              <span>選擇 / 編輯課表</span>
            </button>
          )}

          {activeTab === 'stopwatch' && (
            <button
              type="button"
              onClick={handleRecordLap}
              disabled={!timer.hasStarted && !timer.running}
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-black cursor-pointer active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: theme.secondary,
                color: '#050507',
              }}
            >
              <Flag className="w-4 h-4" />
              <span>計圈 / 分段</span>
            </button>
          )}
        </div>

        {/* Center Primary Transport Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {!isWallSync && (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-sm font-bold cursor-pointer active:scale-95"
                style={{
                  backgroundColor: theme.bg,
                  border: `1.5px solid ${theme.border}`,
                  color: theme.text,
                }}
                aria-label="重置"
              >
                <RotateCcw className="w-5 h-5" />
                <span className="hidden md:inline">重置</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePlay}
                className="flex items-center justify-center gap-2 px-7 sm:px-10 py-3.5 rounded-2xl text-base sm:text-lg font-black shadow-lg cursor-pointer active:scale-95 transition-transform"
                style={{
                  backgroundColor: timer.running ? theme.secondary : theme.accent,
                  color: theme.isLight && !timer.running ? '#ffffff' : '#050507',
                  boxShadow: theme.isLed && !timer.running ? theme.glow : undefined,
                }}
              >
                {timer.running ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
                <span>
                  {timer.running
                    ? '暫停'
                    : progress?.phase === 'finished'
                      ? '再來一輪'
                      : timer.hasStarted
                        ? '繼續'
                        : '開始'}
                </span>
              </button>

              {activeTab === 'workout' && activePlan && activePlan.segments.length > 1 && (
                <button
                  type="button"
                  onClick={handleSkipSegment}
                  title="跳至下一段"
                  className="flex items-center justify-center gap-1 px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: theme.bg,
                    border: `1.5px solid ${theme.border}`,
                    color: theme.text,
                  }}
                >
                  <SkipForward className="w-5 h-5" />
                  <span className="hidden md:inline">下段</span>
                </button>
              )}
            </>
          )}

          {isWallSync && (
            <div
              className="text-xs sm:text-sm font-bold px-4 py-2 rounded-xl"
              style={{ color: theme.muted }}
            >
              已自動對齊系統即時時間
            </div>
          )}
        </div>

        {/* Right Wet-Hand Screen Lock */}
        <button
          type="button"
          onClick={() => setScreenLocked(true)}
          title="開啟濕手防誤觸鎖定"
          className="flex items-center gap-1.5 px-3 sm:px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
          style={{
            backgroundColor: theme.bg,
            border: `1.5px solid ${theme.border}`,
            color: theme.text,
          }}
        >
          <Lock className="w-4 h-4" style={{ color: theme.accent }} />
          <span className="hidden sm:inline">防誤觸鎖定</span>
        </button>
      </footer>

      {/* Modals & Drawers */}
      <QuickIntervalModal
        open={intervalModalOpen}
        onClose={() => setIntervalModalOpen(false)}
        config={quickInterval}
        onChange={updateQuickInterval}
        countDirection={prefs.countDirection}
        onCountDirectionChange={(dir) => updatePrefs({ countDirection: dir })}
        theme={theme}
      />

      <WorkoutDrawer
        open={workoutDrawerOpen}
        onClose={() => setWorkoutDrawerOpen(false)}
        workouts={allWorkouts}
        activeWorkoutId={selectedWorkout?.id ?? ''}
        onSelectWorkout={handleSelectWorkout}
        onSaveWorkout={handleSaveWorkout}
        onDeleteWorkout={handleDeleteWorkout}
        theme={theme}
      />

      <PaceCalculatorModal
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        onApplyToInterval={handleApplyCalculator}
        theme={theme}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        onChange={updatePrefs}
        theme={theme}
        wakeLockSupported={wakeLockSupported}
        wakeLockActive={wakeLockActive}
      />

      <WetHandLockOverlay
        locked={screenLocked}
        onUnlock={() => setScreenLocked(false)}
        theme={theme}
      />
    </div>
  );
}

export default App;
