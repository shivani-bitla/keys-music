import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, WheelEvent } from 'react';
import {
  DETENTS,
  MAX_RATE,
  MIN_RATE,
  clamp,
  formatRate,
  nudgeRate,
  positionToRate,
  rateToPosition,
  roundRate,
  snapPosition,
} from '../lib/speedScale';

interface Props {
  rate: number;
  onChange: (rate: number) => void;
}

/**
 * Logarithmic speed slider (0.25x to 4x, 1x in the middle).
 *
 * Pointer moves are coalesced to one update per animation frame, the drag uses
 * pointer capture, and the thumb moves with a transform. Near a detent the
 * value snaps; hold Alt to move freely.
 */
export function SpeedSlider({ rate, onChange }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ x: number; alt: boolean } | null>(null);
  const frame = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const t = rateToPosition(rate);

  const flush = () => {
    frame.current = null;
    const track = trackRef.current;
    const p = pending.current;
    if (!track || !p) return;
    const box = track.getBoundingClientRect();
    const raw = clamp((p.x - box.left) / box.width, 0, 1);
    const pos = p.alt ? raw : snapPosition(raw);
    onChangeRef.current(roundRate(positionToRate(pos)));
  };

  const schedule = (x: number, alt: boolean) => {
    pending.current = { x, alt };
    frame.current ??= requestAnimationFrame(flush);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    schedule(e.clientX, e.altKey);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    schedule(e.clientX, e.altKey);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const fine = e.shiftKey ? 1 / 128 : 1 / 32;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = nudgeRate(rate, 1, fine);
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = nudgeRate(rate, -1, fine);
        break;
      case 'PageUp':
        next = nudgeRate(rate, 4);
        break;
      case 'PageDown':
        next = nudgeRate(rate, -4);
        break;
      case 'Home':
        next = MIN_RATE;
        break;
      case 'End':
        next = MAX_RATE;
        break;
    }
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    onChange(next);
  };

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.deltaY === 0) return;
    onChange(nudgeRate(rate, e.deltaY < 0 ? 1 : -1, 1 / 64));
  };

  return (
    <div className="speed">
      <div
        ref={trackRef}
        className="slider speed-slider"
        role="slider"
        tabIndex={0}
        aria-label="Playback speed"
        aria-valuemin={MIN_RATE}
        aria-valuemax={MAX_RATE}
        aria-valuenow={roundRate(rate)}
        aria-valuetext={`${roundRate(rate)} times`}
        title="Speed: drag, scroll or use [ ]. Double-click for 1x. Alt for no snapping."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onWheel={onWheel}
        onDoubleClick={() => onChange(1)}
      >
        <div className="slider-track">
          <div className="slider-fill" style={{ transform: `scaleX(${t})` }} />
        </div>
        {DETENTS.map((d) => (
          <span
            key={d}
            className={`detent${d === 1 ? ' detent-home' : ''}`}
            style={{ left: `${rateToPosition(d) * 100}%` }}
            aria-hidden="true"
          />
        ))}
        <div className="slider-rail" style={{ transform: `translateX(${t * 100}%)` }} aria-hidden="true">
          <span className="slider-thumb" />
        </div>
      </div>
      <output className="speed-value" aria-hidden="true">
        {formatRate(rate)}
      </output>
    </div>
  );
}
