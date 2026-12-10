import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { PlayerController } from '../player/PlayerController';
import { clamp } from '../lib/speedScale';
import { formatTime, spokenTime } from '../lib/format';

interface Props {
  player: PlayerController;
  duration: number;
  stepSize: number;
}

/**
 * The playhead is drawn from an animation-frame loop that reads
 * player.getTime() and writes transforms directly, so it moves smoothly
 * (timeupdate only fires about 4 times a second) without re-rendering React.
 */
export function Timeline({ player, duration, stepSize }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const playedRef = useRef<HTMLDivElement>(null);
  const bufferedRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  const pendingX = useRef<number | null>(null);
  const [hover, setHover] = useState<{ x: number; time: number } | null>(null);
  const [ariaNow, setAriaNow] = useState(0);
  const known = Number.isFinite(duration) && duration > 0;

  useEffect(() => {
    let frame = 0;
    let lastShown = -1;
    let lastAria = -1;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const d = player.element?.duration ?? NaN;
      const ok = Number.isFinite(d) && d > 0;
      const time = player.getTime();
      const p = ok ? clamp(time / d, 0, 1) : 0;
      const b = ok ? clamp(player.getBufferedEnd() / d, 0, 1) : 0;
      if (playedRef.current) playedRef.current.style.transform = `scaleX(${p})`;
      if (bufferedRef.current) bufferedRef.current.style.transform = `scaleX(${b})`;
      if (railRef.current) railRef.current.style.transform = `translateX(${p * 100}%)`;
      const whole = Math.floor(time);
      if (whole !== lastShown && timeRef.current) {
        lastShown = whole;
        timeRef.current.textContent = formatTime(time);
      }
      // Screen readers only need coarse updates.
      if (Math.abs(whole - lastAria) >= 5) {
        lastAria = whole;
        setAriaNow(whole);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [player]);

  const timeAt = (clientX: number) => {
    const box = trackRef.current!.getBoundingClientRect();
    return { x: clientX - box.left, time: clamp((clientX - box.left) / box.width, 0, 1) * duration };
  };

  const flushDrag = () => {
    if (pendingX.current === null || !known) return;
    player.seek(timeAt(pendingX.current).time);
    pendingX.current = null;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !known) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    pendingX.current = e.clientX;
    flushDrag();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!known) return;
    setHover(timeAt(e.clientX));
    if (!dragging.current) return;
    const first = pendingX.current === null;
    pendingX.current = e.clientX;
    if (first) requestAnimationFrame(flushDrag);
  };
  const endDrag = () => {
    dragging.current = false;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, () => void> = {
      ArrowLeft: () => player.step(-stepSize),
      ArrowRight: () => player.step(stepSize),
      PageDown: () => player.step(-60),
      PageUp: () => player.step(60),
      Home: () => player.seek(0),
      End: () => player.seek(Math.max(0, duration - 0.05)),
    };
    const fn = map[e.key];
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div className="timeline">
      <span ref={timeRef} className="time time-current">
        0:00
      </span>
      <div
        ref={trackRef}
        className="slider timeline-slider"
        role="slider"
        tabIndex={known ? 0 : -1}
        aria-label="Seek"
        aria-disabled={!known}
        aria-valuemin={0}
        aria-valuemax={known ? Math.floor(duration) : 0}
        aria-valuenow={ariaNow}
        aria-valuetext={known ? `${spokenTime(ariaNow)} of ${spokenTime(duration)}` : 'No media'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
      >
        <div className="slider-track">
          <div ref={bufferedRef} className="slider-buffered" />
          <div ref={playedRef} className="slider-fill" />
        </div>
        <div ref={railRef} className="slider-rail" aria-hidden="true">
          <span className="slider-thumb" />
        </div>
        {hover && (
          <span className="hover-time" style={{ left: hover.x }} aria-hidden="true">
            {formatTime(hover.time)}
          </span>
        )}
      </div>
      <span className="time">{known ? formatTime(duration) : '--:--'}</span>
    </div>
  );
}
