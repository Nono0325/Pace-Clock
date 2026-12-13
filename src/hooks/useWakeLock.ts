import { useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (event: string, listener: () => void) => void;
}

export function useWakeLock(enabled: boolean) {
  const supported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (navigator as unknown as { wakeLock?: { request?: unknown } }).wakeLock?.request ===
      'function';

  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!supported) return;

    let cancelled = false;

    const acquire = async () => {
      if (!enabled || document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        setActive(true);
        sentinel.addEventListener('release', () => {
          setActive(false);
        });
      } catch {
        setActive(false);
      }
    };

    const release = async () => {
      if (sentinelRef.current && !sentinelRef.current.released) {
        try {
          await sentinelRef.current.release();
        } catch {
          // Ignore release failure
        }
      }
      sentinelRef.current = null;
      setActive(false);
    };

    if (enabled) {
      void acquire();
    } else {
      void release();
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        void acquire();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      void release();
    };
  }, [enabled, supported]);

  return { supported, active };
}
