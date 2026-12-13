import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialTimerState,
  getElapsedMs,
  pauseTimer,
  resetTimer,
  startTimer,
} from '../engine/timerEngine';
import type { MonotonicTimerState } from '../types/paceClock';

export function useMonotonicTimer(options?: { wallSync?: boolean }) {
  const wallSync = options?.wallSync ?? false;
  const [timerState, setTimerState] = useState<MonotonicTimerState>(createInitialTimerState);
  const stateRef = useRef<MonotonicTimerState>(timerState);
  stateRef.current = timerState;

  const [elapsedMs, setElapsedMs] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    if (!timerState.running && !wallSync) {
      setElapsedMs(timerState.accumulatedMs);
      return;
    }

    let rafId = 0;

    const tick = () => {
      if (wallSync) {
        const now = new Date();
        const msInHour =
          now.getMinutes() * 60_000 + now.getSeconds() * 1000 + now.getMilliseconds();
        setElapsedMs(msInHour);
      } else {
        setElapsedMs(getElapsedMs(stateRef.current, performance.now()));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [timerState.running, timerState.accumulatedMs, wallSync]);

  const start = useCallback(() => {
    setHasStarted(true);
    setTimerState((prev) => startTimer(prev, performance.now()));
  }, []);

  const pause = useCallback(() => {
    setTimerState((prev) => pauseTimer(prev, performance.now()));
  }, []);

  const toggle = useCallback(() => {
    setHasStarted(true);
    setTimerState((prev) =>
      prev.running ? pauseTimer(prev, performance.now()) : startTimer(prev, performance.now())
    );
  }, []);

  const reset = useCallback(() => {
    setHasStarted(false);
    setTimerState(resetTimer());
    setElapsedMs(0);
  }, []);

  const jumpToMs = useCallback((ms: number) => {
    const safeMs = Math.max(0, ms);
    setHasStarted(safeMs > 0);
    setTimerState((prev) => ({
      running: prev.running,
      startMs: prev.running ? performance.now() : null,
      accumulatedMs: safeMs,
    }));
    setElapsedMs(safeMs);
  }, []);

  return {
    elapsedMs,
    running: wallSync ? true : timerState.running,
    hasStarted: wallSync ? true : hasStarted,
    start,
    pause,
    toggle,
    reset,
    jumpToMs,
  };
}
