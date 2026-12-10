/**
 * Logarithmic mapping between a slider position t in [0, 1] and a playback rate.
 *
 *   rate(t) = min * (max / min) ^ t
 *   t(rate) = ln(rate / min) / ln(max / min)
 *
 * With min = 0.25 and max = 4, 1x is exactly in the middle and every equal
 * distance along the track is an equal ratio of speed.
 */
export const MIN_RATE = 0.25;
export const MAX_RATE = 4;

/** Speeds the slider gently snaps to while dragging. */
export const DETENTS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;

/** Snap distance, as a fraction of the track. */
export const SNAP_RADIUS = 0.015;

const LOG_SPAN = Math.log(MAX_RATE / MIN_RATE);

export const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export function positionToRate(t: number): number {
  return MIN_RATE * Math.exp(clamp(t, 0, 1) * LOG_SPAN);
}

export function rateToPosition(rate: number): number {
  return clamp(Math.log(rate / MIN_RATE) / LOG_SPAN, 0, 1);
}

/** Snap t to the nearest detent if it is within SNAP_RADIUS of the track. */
export function snapPosition(t: number, radius = SNAP_RADIUS): number {
  let best = t;
  let bestDistance = radius;
  for (const detent of DETENTS) {
    const d = Math.abs(rateToPosition(detent) - t);
    if (d <= bestDistance) {
      best = rateToPosition(detent);
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Move the rate by a number of slider steps. A step of 1/32 of the track is a
 * ratio of 16^(1/32) ≈ 1.09 (about 9%).
 */
export function nudgeRate(rate: number, steps: number, stepSize = 1 / 32): number {
  return roundRate(positionToRate(rateToPosition(rate) + steps * stepSize));
}

/** Round to 2 decimals and drop float noise near detents (0.9999 -> 1). */
export function roundRate(rate: number): number {
  const rounded = Math.round(rate * 100) / 100;
  return clamp(rounded, MIN_RATE, MAX_RATE);
}

export function formatRate(rate: number): string {
  const r = roundRate(rate);
  return `${Number.isInteger(r) ? r.toFixed(1) : String(r)}x`;
}
