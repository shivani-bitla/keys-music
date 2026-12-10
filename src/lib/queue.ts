import type { MediaItem, RepeatMode } from '../types';

export interface QueueState {
  items: MediaItem[];
  /** Index into items of the current item, -1 when nothing is selected. */
  current: number;
  repeat: RepeatMode;
  shuffle: boolean;
  /** Play order as indexes into items. Identity unless shuffle is on. */
  order: number[];
}

export type QueueAction =
  | { type: 'load'; items: MediaItem[] }
  | { type: 'play'; index: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'ended' }
  | { type: 'remove'; index: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'setRepeat'; repeat: RepeatMode }
  | { type: 'toggleShuffle' };

export const initialQueue: QueueState = {
  items: [],
  current: -1,
  repeat: 'off',
  shuffle: false,
  order: [],
};

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Fisher-Yates that keeps `first` at the front, so shuffling never interrupts playback. */
export function shuffledOrder(n: number, first: number, random: () => number = Math.random): number[] {
  const rest = identity(n).filter((i) => i !== first);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j]!, rest[i]!];
  }
  return first >= 0 && first < n ? [first, ...rest] : rest;
}

function stepIndex(state: QueueState, delta: 1 | -1, wrap: boolean): number {
  const { order, current } = state;
  if (order.length === 0) return -1;
  const pos = order.indexOf(current);
  let next = pos + delta;
  if (next >= order.length) next = wrap ? 0 : -1;
  if (next < 0 && delta === -1) next = wrap ? order.length - 1 : 0;
  return next === -1 ? -1 : order[next]!;
}

export function createQueueReducer(random: () => number = Math.random) {
  return function queueReducer(state: QueueState, action: QueueAction): QueueState {
    switch (action.type) {
      case 'load': {
        const n = action.items.length;
        const current = n > 0 ? 0 : -1;
        return {
          ...state,
          items: action.items,
          current,
          order: state.shuffle ? shuffledOrder(n, current, random) : identity(n),
        };
      }
      case 'play':
        if (action.index < 0 || action.index >= state.items.length) return state;
        return { ...state, current: action.index };
      case 'next': {
        const next = stepIndex(state, 1, state.repeat !== 'off');
        return next === -1 ? state : { ...state, current: next };
      }
      case 'prev': {
        const prev = stepIndex(state, -1, state.repeat !== 'off');
        return prev === -1 ? state : { ...state, current: prev };
      }
      case 'ended': {
        // repeat 'one' is handled by the player (it restarts the element);
        // here it means "stay on this item".
        if (state.repeat === 'one') return state;
        const next = stepIndex(state, 1, state.repeat === 'all');
        return next === -1 ? { ...state, current: state.current } : { ...state, current: next };
      }
      case 'remove': {
        const { index } = action;
        if (index < 0 || index >= state.items.length) return state;
        const items = state.items.filter((_, i) => i !== index);
        const order = state.order.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i));
        let current = state.current;
        if (index < current) current -= 1;
        else if (index === current) current = items.length === 0 ? -1 : Math.min(index, items.length - 1);
        return { ...state, items, order, current };
      }
      case 'move': {
        const { from, to } = action;
        const n = state.items.length;
        if (from === to || from < 0 || to < 0 || from >= n || to >= n) return state;
        const items = [...state.items];
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved!);
        // Map every old index to its new index.
        const remap = (i: number) => {
          if (i === from) return to;
          if (from < to && i > from && i <= to) return i - 1;
          if (from > to && i >= to && i < from) return i + 1;
          return i;
        };
        const order = state.shuffle ? state.order.map(remap) : identity(n);
        return { ...state, items, order, current: state.current === -1 ? -1 : remap(state.current) };
      }
      case 'setRepeat':
        return { ...state, repeat: action.repeat };
      case 'toggleShuffle': {
        const shuffle = !state.shuffle;
        const n = state.items.length;
        return {
          ...state,
          shuffle,
          order: shuffle ? shuffledOrder(n, state.current, random) : identity(n),
        };
      }
    }
  };
}

export const queueReducer = createQueueReducer();

/** True when 'ended' on the current item should stop playback. */
export function isLastInOrder(state: QueueState): boolean {
  return state.order.indexOf(state.current) === state.order.length - 1;
}
