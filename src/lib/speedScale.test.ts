import { describe, expect, it } from 'vitest';
import { DETENTS, formatRate, nudgeRate, positionToRate, rateToPosition, snapPosition } from './speedScale';

describe('speed scale', () => {
  it('puts 1x exactly in the middle and the ends at 0.25x and 4x', () => {
    expect(positionToRate(0)).toBeCloseTo(0.25);
    expect(positionToRate(0.5)).toBeCloseTo(1);
    expect(positionToRate(1)).toBeCloseTo(4);
  });

  it('makes equal distances equal ratios', () => {
    expect(positionToRate(0.25)).toBeCloseTo(0.5);
    expect(positionToRate(0.75)).toBeCloseTo(2);
    const ratio = (a: number, b: number) => positionToRate(b) / positionToRate(a);
    expect(ratio(0.1, 0.3)).toBeCloseTo(ratio(0.6, 0.8));
  });

  it('round-trips position and rate', () => {
    for (const t of [0, 0.13, 0.5, 0.77, 1]) {
      expect(rateToPosition(positionToRate(t))).toBeCloseTo(t);
    }
  });

  it('clamps out-of-range input', () => {
    expect(positionToRate(-1)).toBeCloseTo(0.25);
    expect(positionToRate(2)).toBeCloseTo(4);
    expect(rateToPosition(16)).toBe(1);
    expect(rateToPosition(0.01)).toBe(0);
  });

  it('snaps to a detent within the radius and not outside it', () => {
    const one = rateToPosition(1);
    expect(snapPosition(one + 0.01)).toBe(one);
    expect(snapPosition(one - 0.014)).toBe(one);
    expect(snapPosition(one + 0.03)).toBeCloseTo(one + 0.03);
  });

  it('snaps to the nearest detent when two are in range', () => {
    const p = rateToPosition(1.25);
    expect(snapPosition(p - 0.001, 0.2)).toBe(p);
  });

  it('keeps every detent inside the range', () => {
    for (const d of DETENTS) {
      expect(rateToPosition(d)).toBeGreaterThan(0);
      expect(rateToPosition(d)).toBeLessThan(1);
    }
  });

  it('nudges by about 9% per step and stays in range', () => {
    expect(nudgeRate(1, 1)).toBeCloseTo(1.09, 2);
    expect(nudgeRate(1, -1)).toBeCloseTo(0.92, 2);
    expect(nudgeRate(4, 5)).toBe(4);
    expect(nudgeRate(0.25, -5)).toBe(0.25);
  });

  it('formats rates for display', () => {
    expect(formatRate(1)).toBe('1.0x');
    expect(formatRate(1.2549)).toBe('1.25x');
    expect(formatRate(0.9999)).toBe('1.0x');
  });
});
