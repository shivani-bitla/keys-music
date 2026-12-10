import { describe, expect, it } from 'vitest';
import { SpeedRamp } from './speedRamp';
import type { Scheduler } from './speedRamp';

/** A fake animation-frame scheduler driven by hand. */
function fakeScheduler() {
  let now = 0;
  let queued: ((t: number) => void) | null = null;
  const scheduler: Scheduler = {
    request: (cb) => {
      queued = cb;
      return 1;
    },
    cancel: () => {
      queued = null;
    },
    now: () => now,
  };
  const frame = (dt: number) => {
    now += dt;
    const cb = queued;
    queued = null;
    cb?.(now);
  };
  const run = (ms: number, dt = 16) => {
    for (let t = 0; t < ms; t += dt) frame(dt);
  };
  return { scheduler, frame, run, pending: () => queued !== null };
}

describe('SpeedRamp', () => {
  it('glides toward the target instead of jumping', () => {
    const writes: number[] = [];
    const fake = fakeScheduler();
    const ramp = new SpeedRamp((r) => writes.push(r), 1, { scheduler: fake.scheduler });
    ramp.setTarget(2);
    fake.frame(16);
    expect(ramp.current).toBeGreaterThan(1);
    expect(ramp.current).toBeLessThan(1.3);
    fake.run(1000);
    expect(ramp.current).toBe(2);
    expect(writes.at(-1)).toBe(2);
    // Values rise monotonically: no overshoot.
    for (let i = 1; i < writes.length; i++) expect(writes[i]!).toBeGreaterThanOrEqual(writes[i - 1]!);
  });

  it('stops scheduling frames once settled', () => {
    const fake = fakeScheduler();
    const ramp = new SpeedRamp(() => {}, 1, { scheduler: fake.scheduler });
    ramp.setTarget(0.5);
    fake.run(1000);
    expect(ramp.isRunning).toBe(false);
    expect(fake.pending()).toBe(false);
  });

  it('takes the same time for equal ratios (log space)', () => {
    const settleTime = (from: number, to: number) => {
      const fake = fakeScheduler();
      const ramp = new SpeedRamp(() => {}, from, { scheduler: fake.scheduler });
      ramp.setTarget(to);
      let t = 0;
      while (ramp.isRunning && t < 5000) {
        fake.frame(16);
        t += 16;
      }
      return t;
    };
    expect(settleTime(1, 2)).toBe(settleTime(2, 4));
  });

  it('is frame-rate independent', () => {
    const at = (dt: number) => {
      const fake = fakeScheduler();
      const ramp = new SpeedRamp(() => {}, 1, { scheduler: fake.scheduler });
      ramp.setTarget(2);
      fake.run(96, dt);
      return ramp.current;
    };
    expect(at(8)).toBeCloseTo(at(16), 2);
  });

  it('skips tiny writes', () => {
    const writes: number[] = [];
    const fake = fakeScheduler();
    const ramp = new SpeedRamp((r) => writes.push(r), 1, { scheduler: fake.scheduler });
    ramp.setTarget(1.004);
    fake.run(500);
    expect(writes).toEqual([1.004]);
  });

  it('jumpTo applies immediately', () => {
    const writes: number[] = [];
    const ramp = new SpeedRamp((r) => writes.push(r), 1, { scheduler: fakeScheduler().scheduler });
    ramp.jumpTo(1.5);
    expect(writes).toEqual([1.5]);
    expect(ramp.current).toBe(1.5);
  });
});
