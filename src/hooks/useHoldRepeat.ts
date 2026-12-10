import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { HOLD_DELAY, REPEAT_INTERVAL, holdMultiplier } from '../lib/stepper';

/**
 * Press-and-hold repeat for a button: fires once on press, then after
 * HOLD_DELAY repeats every REPEAT_INTERVAL with a growing multiplier
 * (x1, x2, x4, x8 for each second of repeating).
 */
export function useHoldRepeat(action: (multiplier: number) => void) {
  const actionRef = useRef(action);
  useEffect(() => {
    actionRef.current = action;
  }, [action]);

  const timers = useRef<{ delay?: number; interval?: number }>({});

  const stop = useCallback(() => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.interval);
    timers.current = {};
  }, []);

  const start = useCallback(() => {
    stop();
    actionRef.current(1);
    timers.current.delay = window.setTimeout(() => {
      const startedAt = performance.now();
      timers.current.interval = window.setInterval(() => {
        actionRef.current(holdMultiplier(performance.now() - startedAt));
      }, REPEAT_INTERVAL);
    }, HOLD_DELAY);
  }, [stop]);

  useEffect(() => stop, [stop]);

  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      start();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        start();
      }
    },
    onKeyUp: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') stop();
    },
    // Pointer and keyboard are handled above; swallow the synthetic click.
    onClick: (e: MouseEvent<HTMLElement>) => e.preventDefault(),
    onBlur: stop,
  };
}
