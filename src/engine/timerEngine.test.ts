import { describe, expect, it } from 'vitest';
import {
  calculateSwimSplits,
  computeWorkoutProgress,
  createInitialTimerState,
  formatClockMs,
  formatSecondsCompact,
  getElapsedMs,
  getWorkoutTotalDistance,
  getWorkoutTotalDurationMs,
  pauseTimer,
  resetTimer,
  startTimer,
} from './timerEngine';
import type { WorkoutPlan } from '../types/paceClock';

describe('Monotonic Timer Engine', () => {
  it('tracks elapsed time accurately across start, pause, resume, and reset without drift', () => {
    let state = createInitialTimerState();
    expect(getElapsedMs(state, 1000)).toBe(0);

    state = startTimer(state, 1000);
    expect(getElapsedMs(state, 4500)).toBe(3500);

    // Calling start again while running should be idempotent
    const sameRef = startTimer(state, 5000);
    expect(sameRef).toBe(state);

    // Pause at t=4500
    state = pauseTimer(state, 4500);
    expect(getElapsedMs(state, 12000)).toBe(3500);

    // Calling pause again while paused should be idempotent
    expect(pauseTimer(state, 15000)).toBe(state);

    // Resume at t=12000 and check 1 hour later
    state = startTimer(state, 12000);
    expect(getElapsedMs(state, 3_612_000)).toBe(3_603_500);

    state = resetTimer();
    expect(getElapsedMs(state, 4_000_000)).toBe(0);
  });

  it('never returns negative elapsed time even if monotonic clock inputs are reversed', () => {
    const state = startTimer(createInitialTimerState(), 5000);
    expect(getElapsedMs(state, 4000)).toBe(0);
  });

  it('formats standard MM:SS, tenths, wrap60, ceilSeconds, and hours properly', () => {
    expect(formatClockMs(0).full).toBe('00:00');
    expect(formatClockMs(-5000).full).toBe('00:00');
    expect(formatClockMs(65_430, { showTenths: true }).full).toBe('01:05.4');
    expect(formatClockMs(125_000, { wrap60: true }).full).toBe(':05');
    expect(formatClockMs(125_600, { wrap60: true, showTenths: true }).full).toBe(':05.6');
    expect(formatClockMs(2_100, { ceilSeconds: true }).full).toBe('00:03');
    expect(formatClockMs(3_661_000).full).toBe('1:01:01');
    expect(formatSecondsCompact(3665)).toBe('1:01:05');
  });
});

describe('Workout & Interval Stepper Engine', () => {
  const plan: WorkoutPlan = {
    id: 'test-plan',
    name: 'Test Set',
    description: '',
    prepSec: 5,
    segments: [
      { id: 'w1', label: 'Warmup', category: 'warmup', reps: 1, intervalSec: 60, distance: 100 },
      { id: 'm1', label: 'Main', category: 'main', reps: 4, intervalSec: 30, distance: 50 },
      { id: 'r1', label: 'Rest', category: 'rest', reps: 1, intervalSec: 20 },
    ],
  };

  it('calculates total duration and total distance excluding rest segments', () => {
    expect(getWorkoutTotalDurationMs(plan)).toBe((60 + 4 * 30 + 20) * 1000);
    expect(getWorkoutTotalDistance(plan)).toBe(300);
  });

  it('handles ready, prep countdown, multi-segment transitions, and finish deterministically', () => {
    const ready = computeWorkoutProgress(plan, 0, false, 3);
    expect(ready.phase).toBe('ready');
    expect(ready.currentRep).toBe(1);

    // Prep countdown at 2.2s elapsed -> 2.8s remaining -> countdown 3
    const prep3 = computeWorkoutProgress(plan, 2200, true, 3);
    expect(prep3.phase).toBe('prep');
    expect(prep3.countdownSec).toBe(3);

    // Exactly at start of Warmup (5000ms)
    const seg0 = computeWorkoutProgress(plan, 5000, true, 3);
    expect(seg0.phase).toBe('active');
    expect(seg0.segmentIndex).toBe(0);
    expect(seg0.currentRep).toBe(1);
    expect(seg0.repRemainingMs).toBe(60_000);

    // Jump straight into Main Set Rep 3 (5s prep + 60s warmup + 60s of 2 reps + 10s = 135s)
    const rep3 = computeWorkoutProgress(plan, 135_000, true, 3);
    expect(rep3.phase).toBe('active');
    expect(rep3.segmentIndex).toBe(1);
    expect(rep3.currentRep).toBe(3);
    expect(rep3.totalRepsInSegment).toBe(4);
    expect(rep3.repElapsedMs).toBe(10_000);
    expect(rep3.repRemainingMs).toBe(20_000);
    expect(rep3.countdownSec).toBeNull();

    // Countdown 1s before rep 3 ends (154.2s -> 0.8s remaining)
    const cue1 = computeWorkoutProgress(plan, 154_200, true, 3);
    expect(cue1.countdownSec).toBe(1);

    // Past total duration (5s + 200s = 205s)
    const done = computeWorkoutProgress(plan, 210_000, true, 3);
    expect(done.phase).toBe('finished');
    expect(done.overallProgress).toBe(1);
  });

  it('handles zero-prep plans and empty segments safely without crashing', () => {
    const noPrep: WorkoutPlan = {
      id: 'no-prep',
      name: 'No Prep',
      description: '',
      prepSec: 0,
      segments: [{ id: 's1', label: 'Sprint', category: 'main', reps: 2, intervalSec: 20 }],
    };
    const started = computeWorkoutProgress(noPrep, 0, true, 3);
    expect(started.phase).toBe('active');
    expect(started.currentRep).toBe(1);

    const emptyPlan: WorkoutPlan = {
      id: 'empty',
      name: 'Empty',
      description: '',
      prepSec: 0,
      segments: [],
    };
    const emptyRes = computeWorkoutProgress(emptyPlan, 1000, true, 3);
    expect(emptyRes.phase).toBe('finished');
  });
});

describe('Swim Pace Calculator', () => {
  it('computes accurate splits and rounds send-off to clean 5-second marks across pool units', () => {
    // 1:40 / 100m (100 sec) in 25m pool with 15s rest per 100m
    const splits25m = calculateSwimSplits(100, '25m', 15);
    expect(splits25m.find((r) => r.distance === 50)?.formatted).toBe('0:50');
    expect(splits25m.find((r) => r.distance === 50)?.suggestedSendOffSec).toBe(60);
    expect(splits25m.find((r) => r.distance === 100)?.suggestedSendOffSec).toBe(115);
    expect(splits25m.find((r) => r.distance === 400)?.formatted).toBe('6:40');

    // 50m pool omits 25m row
    const splits50m = calculateSwimSplits(90, '50m', 10);
    expect(splits50m.some((r) => r.distance === 25)).toBe(false);
    expect(splits50m[0]?.distance).toBe(50);

    // 25yd pool labels in yd and clamps absurdly low pace
    const splitsYd = calculateSwimSplits(5, '25yd', 10);
    expect(splitsYd[0]?.unitLabel).toBe('yd');
    expect(splitsYd.find((r) => r.distance === 100)?.timeSec).toBe(30);
  });
});
