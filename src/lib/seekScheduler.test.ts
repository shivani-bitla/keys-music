import { describe, expect, it } from 'vitest';
import { SeekScheduler } from './seekScheduler';
import type { SeekableMedia } from '../types';

/** A media element whose seeks finish only when we say so. */
function fakeMedia(duration = 100) {
  const listeners = new Set<() => void>();
  const sets: number[] = [];
  let time = 0;
  const media: SeekableMedia = {
    get currentTime() {
      return time;
    },
    set currentTime(t: number) {
      time = t;
      sets.push(t);
    },
    duration,
    addEventListener: (_type, fn) => listeners.add(fn),
    removeEventListener: (_type, fn) => listeners.delete(fn),
  };
  const finishSeek = () => listeners.forEach((fn) => fn());
  return { media, sets, finishSeek };
}

describe('SeekScheduler', () => {
  it('seeks immediately when idle', () => {
    const { media, sets } = fakeMedia();
    new SeekScheduler(media).request(10);
    expect(sets).toEqual([10]);
  });

  it('keeps one seek in flight and jumps to the latest target', () => {
    const { media, sets, finishSeek } = fakeMedia();
    const s = new SeekScheduler(media);
    s.request(10);
    s.request(20);
    s.request(30);
    expect(sets).toEqual([10]);
    finishSeek();
    expect(sets).toEqual([10, 30]);
    finishSeek();
    expect(sets).toEqual([10, 30]);
    expect(s.pendingTarget).toBeNull();
  });

  it('adds rapid steps up exactly, relative to the target', () => {
    const { media, finishSeek } = fakeMedia();
    const s = new SeekScheduler(media);
    for (let i = 0; i < 5; i++) s.step(5);
    expect(s.effectiveTime).toBe(25);
    finishSeek();
    finishSeek();
    expect(media.currentTime).toBe(25);
  });

  it('reports the pending target as the effective time (optimistic UI)', () => {
    const { media } = fakeMedia();
    const s = new SeekScheduler(media);
    s.request(42);
    expect(s.effectiveTime).toBe(42);
  });

  it('clamps to the start and keeps steps short of the end', () => {
    const { media, finishSeek } = fakeMedia(60);
    const s = new SeekScheduler(media);
    s.step(-10);
    expect(s.effectiveTime).toBe(0);
    finishSeek();
    s.step(500);
    expect(s.effectiveTime).toBeCloseTo(59.95);
  });

  it('ignores seeks it did not start', () => {
    const { media, sets, finishSeek } = fakeMedia();
    const s = new SeekScheduler(media);
    finishSeek();
    expect(sets).toEqual([]);
    expect(s.pendingTarget).toBeNull();
  });

  it('notifies subscribers and forgets work on reset', () => {
    const { media } = fakeMedia();
    const s = new SeekScheduler(media);
    let calls = 0;
    s.subscribe(() => calls++);
    s.request(5);
    s.reset();
    expect(calls).toBe(2);
    expect(s.pendingTarget).toBeNull();
  });
});
