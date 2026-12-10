/** Step sizes offered in the step-size menu, in seconds. */
export const STEP_SIZES = [1, 5, 10, 30] as const;
export type StepSize = (typeof STEP_SIZES)[number];
export const DEFAULT_STEP: StepSize = 5;

/** One video frame at 30 fps, for frame stepping while paused. */
export const FRAME_STEP = 1 / 30;

/** Big step for Shift + arrow. */
export const BIG_STEP = 30;

/** Delay before a held button starts repeating, in ms. */
export const HOLD_DELAY = 350;
/** Interval between repeats while held, in ms. */
export const REPEAT_INTERVAL = 90;
/** Maximum step multiplier while held. */
export const MAX_MULTIPLIER = 8;

/**
 * Step multiplier for how long a button has been held (counted from when
 * repeating started): x1 for the first second, then x2, x4, x8.
 */
export function holdMultiplier(repeatingForMs: number): number {
  const doublings = Math.floor(Math.max(0, repeatingForMs) / 1000);
  return Math.min(MAX_MULTIPLIER, 2 ** doublings);
}

export function isStepSize(value: unknown): value is StepSize {
  return STEP_SIZES.includes(value as StepSize);
}
