import type {
  MonotonicTimerState,
  PaceSplitRow,
  PoolUnit,
  WorkoutPlan,
  WorkoutProgress,
} from '../types/paceClock';

export function createInitialTimerState(): MonotonicTimerState {
  return {
    running: false,
    startMs: null,
    accumulatedMs: 0,
  };
}

export function getElapsedMs(state: MonotonicTimerState, nowMs: number): number {
  if (!state.running || state.startMs === null) {
    return Math.max(0, state.accumulatedMs);
  }
  return Math.max(0, state.accumulatedMs + (nowMs - state.startMs));
}

export function startTimer(state: MonotonicTimerState, nowMs: number): MonotonicTimerState {
  if (state.running) return state;
  return {
    running: true,
    startMs: nowMs,
    accumulatedMs: state.accumulatedMs,
  };
}

export function pauseTimer(state: MonotonicTimerState, nowMs: number): MonotonicTimerState {
  if (!state.running) return state;
  return {
    running: false,
    startMs: null,
    accumulatedMs: getElapsedMs(state, nowMs),
  };
}

export function resetTimer(): MonotonicTimerState {
  return createInitialTimerState();
}

export interface FormattedClock {
  hours: number;
  minutes: number;
  seconds: number;
  tenths: number;
  main: string;
  tenthsStr: string;
  full: string;
}

export function formatClockMs(
  rawMs: number,
  options?: {
    showTenths?: boolean;
    wrap60?: boolean;
    ceilSeconds?: boolean;
  }
): FormattedClock {
  const safeMs = Math.max(0, rawMs);
  const showTenths = options?.showTenths ?? false;
  const wrap60 = options?.wrap60 ?? false;
  const ceilSeconds = options?.ceilSeconds ?? false;

  if (wrap60) {
    const modMs = safeMs % 60000;
    const totalTenths = Math.floor(modMs / 100);
    const seconds = Math.floor(modMs / 1000);
    const tenths = totalTenths % 10;
    const secStr = String(seconds).padStart(2, '0');
    const tenthsStr = `.${tenths}`;
    return {
      hours: 0,
      minutes: 0,
      seconds,
      tenths,
      main: `:${secStr}`,
      tenthsStr,
      full: showTenths ? `:${secStr}${tenthsStr}` : `:${secStr}`,
    };
  }

  let totalSeconds: number;
  let tenths: number;

  if (ceilSeconds && !showTenths) {
    totalSeconds = Math.ceil(safeMs / 1000);
    tenths = 0;
  } else {
    const totalTenths = Math.floor(safeMs / 100);
    totalSeconds = Math.floor(totalTenths / 10);
    tenths = totalTenths % 10;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const minStr = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes).padStart(2, '0');
  const secStr = String(seconds).padStart(2, '0');
  const main = hours > 0 ? `${hours}:${minStr}:${secStr}` : `${minStr}:${secStr}`;
  const tenthsStr = `.${tenths}`;

  return {
    hours,
    minutes,
    seconds,
    tenths,
    main,
    tenthsStr,
    full: showTenths ? `${main}${tenthsStr}` : main,
  };
}

export function formatSecondsCompact(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getWorkoutTotalDurationMs(plan: WorkoutPlan): number {
  const segmentsMs = plan.segments.reduce(
    (sum, seg) => sum + Math.max(1, seg.reps) * Math.max(1, seg.intervalSec) * 1000,
    0
  );
  return segmentsMs;
}

export function getWorkoutTotalDistance(plan: WorkoutPlan): number {
  return plan.segments.reduce((sum, seg) => {
    if (!seg.distance || seg.category === 'rest') return sum;
    return sum + seg.distance * Math.max(1, seg.reps);
  }, 0);
}

/**
 * Pure monotonic state evaluation for interval & multi-segment workouts.
 * Zero drift even across background throttling or tab switches.
 */
export function computeWorkoutProgress(
  plan: WorkoutPlan,
  elapsedMs: number,
  isStarted: boolean,
  countdownLeadSec = 3
): WorkoutProgress {
  const totalDurationMs = getWorkoutTotalDurationMs(plan);
  const prepDurationMs = Math.max(0, plan.prepSec) * 1000;
  const firstSegment = plan.segments[0] ?? null;

  if (!isStarted && elapsedMs === 0) {
    const firstRepMs = firstSegment ? firstSegment.intervalSec * 1000 : 0;
    return {
      phase: 'ready',
      totalElapsedMs: 0,
      totalDurationMs,
      totalRemainingMs: totalDurationMs,
      prepRemainingMs: prepDurationMs,
      segmentIndex: 0,
      segment: firstSegment,
      nextSegment: plan.segments[1] ?? null,
      currentRep: 1,
      totalRepsInSegment: firstSegment?.reps ?? 0,
      repElapsedMs: 0,
      repRemainingMs: firstRepMs,
      repDurationMs: firstRepMs,
      overallProgress: 0,
      repProgress: 0,
      countdownSec: null,
      cueKey: 'ready',
    };
  }

  // Preparation countdown phase before Rep 1 starts
  if (elapsedMs < prepDurationMs) {
    const prepRemainingMs = prepDurationMs - elapsedMs;
    const ceilSec = Math.ceil(prepRemainingMs / 1000);
    const countdownSec = ceilSec >= 1 && ceilSec <= countdownLeadSec ? ceilSec : null;
    const firstRepMs = firstSegment ? firstSegment.intervalSec * 1000 : 0;

    return {
      phase: 'prep',
      totalElapsedMs: 0,
      totalDurationMs,
      totalRemainingMs: totalDurationMs,
      prepRemainingMs,
      segmentIndex: 0,
      segment: firstSegment,
      nextSegment: plan.segments[1] ?? null,
      currentRep: 1,
      totalRepsInSegment: firstSegment?.reps ?? 0,
      repElapsedMs: 0,
      repRemainingMs: firstRepMs,
      repDurationMs: firstRepMs,
      overallProgress: 0,
      repProgress: 0,
      countdownSec,
      cueKey: 'prep',
    };
  }

  const activeElapsedMs = elapsedMs - prepDurationMs;

  if (totalDurationMs === 0 || activeElapsedMs >= totalDurationMs) {
    const lastIdx = Math.max(0, plan.segments.length - 1);
    const lastSeg = plan.segments[lastIdx] ?? null;
    const lastRepMs = lastSeg ? lastSeg.intervalSec * 1000 : 0;
    return {
      phase: 'finished',
      totalElapsedMs: totalDurationMs,
      totalDurationMs,
      totalRemainingMs: 0,
      prepRemainingMs: 0,
      segmentIndex: lastIdx,
      segment: lastSeg,
      nextSegment: null,
      currentRep: lastSeg?.reps ?? 0,
      totalRepsInSegment: lastSeg?.reps ?? 0,
      repElapsedMs: lastRepMs,
      repRemainingMs: 0,
      repDurationMs: lastRepMs,
      overallProgress: 1,
      repProgress: 1,
      countdownSec: null,
      cueKey: 'finished',
    };
  }

  // Find active segment and rep deterministically
  let cursorMs = 0;
  for (let i = 0; i < plan.segments.length; i++) {
    const seg = plan.segments[i];
    const reps = Math.max(1, seg.reps);
    const repDurationMs = Math.max(1, seg.intervalSec) * 1000;
    const segDurationMs = reps * repDurationMs;

    if (activeElapsedMs < cursorMs + segDurationMs) {
      const withinSegMs = activeElapsedMs - cursorMs;
      const repZeroIdx = Math.min(reps - 1, Math.floor(withinSegMs / repDurationMs));
      const repElapsedMs = withinSegMs - repZeroIdx * repDurationMs;
      const repRemainingMs = Math.max(0, repDurationMs - repElapsedMs);
      const ceilRemSec = Math.ceil(repRemainingMs / 1000);

      // Show countdown cues at the end of a rep (for next send-off or finish)
      const isShortRep = seg.intervalSec <= countdownLeadSec;
      const countdownSec =
        !isShortRep && ceilRemSec >= 1 && ceilRemSec <= countdownLeadSec ? ceilRemSec : null;

      return {
        phase: 'active',
        totalElapsedMs: activeElapsedMs,
        totalDurationMs,
        totalRemainingMs: Math.max(0, totalDurationMs - activeElapsedMs),
        prepRemainingMs: 0,
        segmentIndex: i,
        segment: seg,
        nextSegment: plan.segments[i + 1] ?? null,
        currentRep: repZeroIdx + 1,
        totalRepsInSegment: reps,
        repElapsedMs,
        repRemainingMs,
        repDurationMs,
        overallProgress: activeElapsedMs / totalDurationMs,
        repProgress: repElapsedMs / repDurationMs,
        countdownSec,
        cueKey: `seg-${i}-rep-${repZeroIdx + 1}`,
      };
    }

    cursorMs += segDurationMs;
  }

  // Fallback finished state
  return computeWorkoutProgress(plan, prepDurationMs + totalDurationMs, true, countdownLeadSec);
}

/**
 * Calculate swimming split times & recommended 5-second-rounded send-off intervals.
 */
export function calculateSwimSplits(
  pacePer100Sec: number,
  poolUnit: PoolUnit,
  restPer100Sec = 15
): PaceSplitRow[] {
  const safePace = Math.max(30, pacePer100Sec);
  const isYards = poolUnit === '25yd';
  const unitLabel = isYards ? 'yd' : 'm';
  const distances =
    poolUnit === '50m'
      ? [50, 100, 150, 200, 400, 800, 1500]
      : [25, 50, 75, 100, 200, 400, 800, 1500];

  return distances.map((distance) => {
    const timeSec = (safePace / 100) * distance;
    const scaledRest = Math.max(5, Math.round((restPer100Sec * distance) / 100));
    const rawSendOff = timeSec + scaledRest;
    // Round up to clean 5-second swim clock send-off
    const suggestedSendOffSec = Math.ceil(rawSendOff / 5) * 5;

    return {
      distance,
      unitLabel,
      timeSec,
      formatted: formatSecondsCompact(timeSec),
      suggestedSendOffSec,
      suggestedSendOffFormatted: formatSecondsCompact(suggestedSendOffSec),
    };
  });
}
