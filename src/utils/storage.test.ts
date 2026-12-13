import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES } from '../data/presets';
import {
  DEFAULT_QUICK_INTERVAL,
  sanitizePreferences,
  sanitizeQuickInterval,
  sanitizeWorkoutList,
} from './storage';

describe('Storage Schema Sanitization & Security Hardening', () => {
  it('rejects invalid theme IDs, sound profiles, and out-of-range numbers', () => {
    const tampered = sanitizePreferences({
      theme: '<script>alert(1)</script>',
      soundProfile: 'malicious',
      countDirection: 'sideways',
      countdownLeadSec: 99999,
      showTenths: 'yes',
      __proto__: { polluted: true },
    });

    expect(tampered.theme).toBe(DEFAULT_PREFERENCES.theme);
    expect(tampered.soundProfile).toBe(DEFAULT_PREFERENCES.soundProfile);
    expect(tampered.countDirection).toBe(DEFAULT_PREFERENCES.countDirection);
    expect(tampered.countdownLeadSec).toBe(10); // clamped to safe max
    expect(tampered.showTenths).toBe(DEFAULT_PREFERENCES.showTenths);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it('migrates legacy wrap60AnalogDigital preference safely', () => {
    const migrated = sanitizePreferences({
      theme: 'outdoor-light',
      wrap60AnalogDigital: true,
    });
    expect(migrated.theme).toBe('outdoor-light');
    expect(migrated.wrap60Seconds).toBe(true);
  });

  it('clamps quick interval config against NaN, negative, and extreme values', () => {
    expect(sanitizeQuickInterval(null)).toEqual(DEFAULT_QUICK_INTERVAL);
    const cleaned = sanitizeQuickInterval({
      reps: -50,
      intervalSec: Number.NaN,
      prepSec: 999,
      distance: Infinity,
    });
    expect(cleaned.reps).toBe(1);
    expect(cleaned.intervalSec).toBe(DEFAULT_QUICK_INTERVAL.intervalSec);
    expect(cleaned.prepSec).toBe(60);
    expect(cleaned.distance).toBe(DEFAULT_QUICK_INTERVAL.distance);
  });

  it('filters corrupt workouts, enforces segment bounds, and strips preset flags', () => {
    const raw = [
      null,
      { id: 'bad-no-segments', name: 'Broken' },
      { id: 'empty-segs', name: 'Empty', segments: [] },
      {
        id: 'ok-1',
        name: 'A'.repeat(200),
        prepSec: -10,
        isPreset: true,
        segments: [
          {
            id: 's1',
            label: 'Main',
            category: 'invalid-cat',
            reps: 5000,
            intervalSec: 1,
            distance: 999999,
          },
          {
            id: 's2',
            label: 'Rest',
            category: 'rest',
            reps: 1,
            intervalSec: 30,
            distance: 100, // should be stripped on rest
          },
        ],
      },
    ];

    const cleaned = sanitizeWorkoutList(raw);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].name.length).toBe(80);
    expect(cleaned[0].isPreset).toBe(false);
    expect(cleaned[0].prepSec).toBe(0);
    expect(cleaned[0].segments[0].category).toBe('main');
    expect(cleaned[0].segments[0].reps).toBe(200);
    expect(cleaned[0].segments[0].intervalSec).toBe(5);
    expect(cleaned[0].segments[0].distance).toBe(10000);
    expect(cleaned[0].segments[1].distance).toBeUndefined();
  });
});
