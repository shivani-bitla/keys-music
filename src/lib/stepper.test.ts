import { describe, expect, it } from 'vitest';
import { MAX_MULTIPLIER, holdMultiplier, isStepSize } from './stepper';

describe('stepper', () => {
  it('doubles the step for each second held, up to the cap', () => {
    expect(holdMultiplier(0)).toBe(1);
    expect(holdMultiplier(999)).toBe(1);
    expect(holdMultiplier(1000)).toBe(2);
    expect(holdMultiplier(2500)).toBe(4);
    expect(holdMultiplier(3000)).toBe(8);
    expect(holdMultiplier(60_000)).toBe(MAX_MULTIPLIER);
    expect(holdMultiplier(-5)).toBe(1);
  });

  it('validates step sizes', () => {
    expect(isStepSize(5)).toBe(true);
    expect(isStepSize(7)).toBe(false);
    expect(isStepSize('5')).toBe(false);
  });
});
