import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueuePanel } from '../QueuePanel';
import { initialQueue, queueReducer } from '../../lib/queue';
import type { MediaItem } from '../../types';

const items: MediaItem[] = ['Intro.mp4', 'Theme.mp3'].map((name, i) => ({
  id: String(i),
  name,
  kind: name.endsWith('.mp4') ? 'video' : 'audio',
  mimeType: name.endsWith('.mp4') ? 'video/mp4' : 'audio/mpeg',
  src: `blob:${i}`,
  source: 'local',
  durationMs: i === 0 ? 75_000 : undefined,
}));
const queue = queueReducer(initialQueue, { type: 'load', items });

describe('QueuePanel', () => {
  it('lists items and marks the current one', () => {
    render(<QueuePanel queue={queue} dispatch={() => {}} title="Lectures" />);
    expect(screen.getByRole('heading', { name: 'Lectures' })).toBeInTheDocument();
    expect(screen.getByText('2 items')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Intro/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('1:15')).toBeInTheDocument();
  });

  it('dispatches play, remove and repeat', () => {
    const dispatch = vi.fn();
    render(<QueuePanel queue={queue} dispatch={dispatch} title="Q" />);
    fireEvent.click(screen.getByRole('button', { name: /^Theme/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'play', index: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Theme' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'remove', index: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'setRepeat', repeat: 'all' });
  });
});
