export type AppTab = 'clock' | 'interval' | 'workout' | 'stopwatch' | 'calculator';

export type ThemeId = 'led-red' | 'led-green' | 'sport-dark' | 'outdoor-light';

export type SoundProfile = 'buzzer' | 'whistle' | 'beep';

export type SegmentCategory = 'warmup' | 'main' | 'rest' | 'cooldown';

export type PoolUnit = '25m' | '50m' | '25yd';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
  isLight: boolean;
  isLed: boolean;
  /** Main background color */
  bg: string;
  /** Elevated surface color */
  surface: string;
  /** Subtle border color */
  border: string;
  /** Primary text color */
  text: string;
  /** Secondary muted text */
  muted: string;
  /** Primary accent / digital clock color */
  accent: string;
  /** Accent glow CSS text-shadow for LED themes */
  glow: string;
  /** Secondary highlight */
  secondary: string;
  /** Flash color on countdown (3-2-1) */
  countdownFlash: string;
  /** Flash color on GO / start */
  goFlash: string;
}

export interface WorkoutSegment {
  id: string;
  label: string;
  category: SegmentCategory;
  reps: number;
  intervalSec: number;
  distance?: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description: string;
  prepSec: number;
  segments: WorkoutSegment[];
  isPreset?: boolean;
}

export interface MonotonicTimerState {
  running: boolean;
  startMs: number | null;
  accumulatedMs: number;
}

export interface SplitRecord {
  lapNumber: number;
  lapMs: number;
  cumulativeMs: number;
}

export interface WorkoutProgress {
  phase: 'ready' | 'prep' | 'active' | 'finished';
  totalElapsedMs: number;
  totalDurationMs: number;
  totalRemainingMs: number;
  prepRemainingMs: number;
  segmentIndex: number;
  segment: WorkoutSegment | null;
  nextSegment: WorkoutSegment | null;
  currentRep: number;
  totalRepsInSegment: number;
  repElapsedMs: number;
  repRemainingMs: number;
  repDurationMs: number;
  overallProgress: number; // 0..1
  repProgress: number; // 0..1
  /** Countdown second remaining in current prep or rep (3, 2, 1) */
  countdownSec: number | null;
  /** Unique key that changes whenever a new rep or segment begins */
  cueKey: string;
}

export interface PaceSplitRow {
  distance: number;
  unitLabel: string;
  timeSec: number;
  formatted: string;
  suggestedSendOffSec: number;
  suggestedSendOffFormatted: string;
}

export interface UserPreferences {
  theme: ThemeId;
  showTenths: boolean;
  countDirection: 'down' | 'up';
  soundEnabled: boolean;
  soundProfile: SoundProfile;
  flashEnabled: boolean;
  countdownLeadSec: number;
  wakeLockEnabled: boolean;
  wrap60Seconds: boolean; // show :00-:59 or MM:SS in free clock
  wallSyncMode: boolean; // sync free clock to real wall clock seconds
}
