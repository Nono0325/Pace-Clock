import { DEFAULT_PREFERENCES, PRESET_WORKOUTS, THEME_ORDER } from '../data/presets';
import type {
  SegmentCategory,
  SoundProfile,
  ThemeId,
  UserPreferences,
  WorkoutPlan,
  WorkoutSegment,
} from '../types/paceClock';

const PREFS_KEY = 'swimpace_prefs_v1';
const WORKOUTS_KEY = 'swimpace_custom_workouts_v1';
const QUICK_INTERVAL_KEY = 'swimpace_quick_interval_v1';

const VALID_THEMES = new Set<string>(THEME_ORDER);
const VALID_SOUNDS = new Set<string>(['buzzer', 'whistle', 'beep']);
const VALID_CATEGORIES = new Set<string>(['warmup', 'main', 'rest', 'cooldown']);
const MAX_CUSTOM_WORKOUTS = 50;
const MAX_SEGMENTS_PER_WORKOUT = 60;

export interface QuickIntervalConfig {
  reps: number;
  intervalSec: number;
  prepSec: number;
  distance: number;
}

export const DEFAULT_QUICK_INTERVAL: QuickIntervalConfig = {
  reps: 10,
  intervalSec: 90,
  prepSec: 5,
  distance: 100,
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeText(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function sanitizePreferences(raw: unknown): UserPreferences {
  if (!isPlainRecord(raw)) return { ...DEFAULT_PREFERENCES };

  const theme: ThemeId =
    typeof raw.theme === 'string' && VALID_THEMES.has(raw.theme)
      ? (raw.theme as ThemeId)
      : DEFAULT_PREFERENCES.theme;

  const soundProfile: SoundProfile =
    typeof raw.soundProfile === 'string' && VALID_SOUNDS.has(raw.soundProfile)
      ? (raw.soundProfile as SoundProfile)
      : DEFAULT_PREFERENCES.soundProfile;

  const countDirection: 'down' | 'up' =
    raw.countDirection === 'up' || raw.countDirection === 'down'
      ? raw.countDirection
      : DEFAULT_PREFERENCES.countDirection;

  // Backward compatible with legacy wrap60AnalogDigital key
  const wrap60 =
    typeof raw.wrap60Seconds === 'boolean'
      ? raw.wrap60Seconds
      : typeof raw.wrap60AnalogDigital === 'boolean'
        ? raw.wrap60AnalogDigital
        : DEFAULT_PREFERENCES.wrap60Seconds;

  return {
    theme,
    showTenths: typeof raw.showTenths === 'boolean' ? raw.showTenths : DEFAULT_PREFERENCES.showTenths,
    countDirection,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_PREFERENCES.soundEnabled,
    soundProfile,
    flashEnabled:
      typeof raw.flashEnabled === 'boolean' ? raw.flashEnabled : DEFAULT_PREFERENCES.flashEnabled,
    countdownLeadSec: clampInt(raw.countdownLeadSec, 0, 10, DEFAULT_PREFERENCES.countdownLeadSec),
    wakeLockEnabled:
      typeof raw.wakeLockEnabled === 'boolean'
        ? raw.wakeLockEnabled
        : DEFAULT_PREFERENCES.wakeLockEnabled,
    wrap60Seconds: wrap60,
    wallSyncMode:
      typeof raw.wallSyncMode === 'boolean' ? raw.wallSyncMode : DEFAULT_PREFERENCES.wallSyncMode,
  };
}

function sanitizeSegment(raw: unknown, idx: number): WorkoutSegment | null {
  if (!isPlainRecord(raw)) return null;
  const category: SegmentCategory =
    typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category)
      ? (raw.category as SegmentCategory)
      : 'main';

  const distance =
    raw.distance !== undefined && category !== 'rest'
      ? clampInt(raw.distance, 0, 10000, 0) || undefined
      : undefined;

  return {
    id: sanitizeText(raw.id, `seg-${idx}`, 64),
    label: sanitizeText(raw.label, '訓練段落', 60),
    category,
    reps: clampInt(raw.reps, 1, 200, 1),
    intervalSec: clampInt(raw.intervalSec, 5, 7200, 60),
    distance,
  };
}

export function sanitizeWorkoutList(raw: unknown): WorkoutPlan[] {
  if (!Array.isArray(raw)) return [];
  const result: WorkoutPlan[] = [];

  for (let i = 0; i < Math.min(raw.length, MAX_CUSTOM_WORKOUTS); i++) {
    const item = raw[i];
    if (!isPlainRecord(item) || !Array.isArray(item.segments)) continue;

    const segments = item.segments
      .slice(0, MAX_SEGMENTS_PER_WORKOUT)
      .map((s, sIdx) => sanitizeSegment(s, sIdx))
      .filter((s): s is WorkoutSegment => s !== null);

    if (segments.length === 0) continue;

    result.push({
      id: sanitizeText(item.id, `custom-${i}`, 64),
      name: sanitizeText(item.name, '自訂課表', 80),
      description: sanitizeText(item.description, '', 160),
      prepSec: clampInt(item.prepSec, 0, 60, 5),
      segments,
      isPreset: false,
    });
  }

  return result;
}

export function sanitizeQuickInterval(raw: unknown): QuickIntervalConfig {
  if (!isPlainRecord(raw)) return { ...DEFAULT_QUICK_INTERVAL };
  return {
    reps: clampInt(raw.reps, 1, 200, DEFAULT_QUICK_INTERVAL.reps),
    intervalSec: clampInt(raw.intervalSec, 5, 3600, DEFAULT_QUICK_INTERVAL.intervalSec),
    prepSec: clampInt(raw.prepSec, 0, 60, DEFAULT_QUICK_INTERVAL.prepSec),
    distance: clampInt(raw.distance, 0, 10000, DEFAULT_QUICK_INTERVAL.distance),
  };
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(sanitizePreferences(prefs)));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadCustomWorkouts(): WorkoutPlan[] {
  try {
    const raw = localStorage.getItem(WORKOUTS_KEY);
    if (!raw) return [];
    return sanitizeWorkoutList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCustomWorkouts(workouts: WorkoutPlan[]): void {
  try {
    const onlyCustom = sanitizeWorkoutList(workouts.filter((w) => !w.isPreset));
    localStorage.setItem(WORKOUTS_KEY, JSON.stringify(onlyCustom));
  } catch {
    // Ignore storage errors
  }
}

export function getAllWorkouts(customWorkouts: WorkoutPlan[]): WorkoutPlan[] {
  return [...customWorkouts, ...PRESET_WORKOUTS];
}

export function loadQuickInterval(): QuickIntervalConfig {
  try {
    const raw = localStorage.getItem(QUICK_INTERVAL_KEY);
    if (!raw) return { ...DEFAULT_QUICK_INTERVAL };
    return sanitizeQuickInterval(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_QUICK_INTERVAL };
  }
}

export function saveQuickInterval(cfg: QuickIntervalConfig): void {
  try {
    localStorage.setItem(QUICK_INTERVAL_KEY, JSON.stringify(sanitizeQuickInterval(cfg)));
  } catch {
    // Ignore storage errors
  }
}
