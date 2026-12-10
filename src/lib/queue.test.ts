import { describe, expect, it } from 'vitest';
import { createQueueReducer, initialQueue, isLastInOrder, shuffledOrder } from './queue';
import type { QueueAction, QueueState } from './queue';
import type { MediaItem } from '../types';

const item = (name: string): MediaItem => ({
  id: name,
  name,
  kind: 'audio',
  mimeType: 'audio/mpeg',
  src: `blob:${name}`,
  source: 'local',
});
const items = ['a', 'b', 'c', 'd'].map(item);
// Deterministic "random" for shuffle tests.
const reducer = createQueueReducer(() => 0);
const run = (state: QueueState, ...actions: QueueAction[]) => actions.reduce(reducer, state);
const loaded = run(initialQueue, { type: 'load', items });
const names = (s: QueueState) => s.items.map((i) => i.name).join('');
const current = (s: QueueState) => s.items[s.current]?.name;

describe('queue', () => {
  it('loads with the first item selected', () => {
    expect(loaded.current).toBe(0);
    expect(loaded.order).toEqual([0, 1, 2, 3]);
    expect(run(initialQueue, { type: 'load', items: [] }).current).toBe(-1);
  });

  it('moves next and prev without wrapping when repeat is off', () => {
    const end = run(loaded, { type: 'play', index: 3 }, { type: 'next' });
    expect(current(end)).toBe('d');
    expect(current(run(loaded, { type: 'prev' }))).toBe('a');
    expect(current(run(loaded, { type: 'next' }, { type: 'next' }))).toBe('c');
  });

  it('wraps when repeat is all', () => {
    const s = run(loaded, { type: 'setRepeat', repeat: 'all' }, { type: 'play', index: 3 }, { type: 'next' });
    expect(current(s)).toBe('a');
    expect(current(run(s, { type: 'prev' }))).toBe('d');
  });

  it('handles ended for each repeat mode', () => {
    const last = run(loaded, { type: 'play', index: 3 });
    expect(isLastInOrder(last)).toBe(true);
    expect(current(run(last, { type: 'ended' }))).toBe('d');
    expect(current(run(last, { type: 'setRepeat', repeat: 'all' }, { type: 'ended' }))).toBe('a');
    expect(current(run(loaded, { type: 'setRepeat', repeat: 'one' }, { type: 'ended' }))).toBe('a');
    expect(current(run(loaded, { type: 'ended' }))).toBe('b');
  });

  it('keeps the current item when removing before it', () => {
    const s = run(loaded, { type: 'play', index: 2 }, { type: 'remove', index: 0 });
    expect(names(s)).toBe('bcd');
    expect(current(s)).toBe('c');
  });

  it('selects the next item when removing the current one', () => {
    const s = run(loaded, { type: 'play', index: 1 }, { type: 'remove', index: 1 });
    expect(current(s)).toBe('c');
    const last = run(loaded, { type: 'play', index: 3 }, { type: 'remove', index: 3 });
    expect(current(last)).toBe('c');
    const emptied = run(run(initialQueue, { type: 'load', items: [item('x')] }), { type: 'remove', index: 0 });
    expect(emptied.current).toBe(-1);
  });

  it('keeps the current item when moving items around', () => {
    const s = run(loaded, { type: 'play', index: 1 }, { type: 'move', from: 1, to: 3 });
    expect(names(s)).toBe('acdb');
    expect(current(s)).toBe('b');
    const t = run(loaded, { type: 'play', index: 2 }, { type: 'move', from: 0, to: 3 });
    expect(names(t)).toBe('bcda');
    expect(current(t)).toBe('c');
  });

  it('ignores invalid indexes', () => {
    expect(run(loaded, { type: 'play', index: 9 })).toBe(loaded);
    expect(run(loaded, { type: 'remove', index: -1 })).toBe(loaded);
    expect(run(loaded, { type: 'move', from: 0, to: 9 })).toBe(loaded);
  });

  it('shuffles without interrupting the current item', () => {
    const s = run(loaded, { type: 'play', index: 2 }, { type: 'toggleShuffle' });
    expect(s.order[0]).toBe(2);
    expect([...s.order].sort()).toEqual([0, 1, 2, 3]);
    expect(current(s)).toBe('c');
    const off = run(s, { type: 'toggleShuffle' });
    expect(off.order).toEqual([0, 1, 2, 3]);
  });

  it('produces a permutation that keeps the first element', () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const order = shuffledOrder(10, 4, random);
    expect(order[0]).toBe(4);
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
