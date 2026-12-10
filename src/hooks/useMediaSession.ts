import { useEffect } from 'react';
import type { MediaItem } from '../types';
import type { PlayerController } from '../player/PlayerController';
import { displayName } from '../lib/format';

/** OS media keys, headphone buttons and lock-screen controls. */
export function useMediaSession(
  item: MediaItem | null,
  player: PlayerController,
  stepSize: number,
  onNext: () => void,
  onPrev: () => void,
) {
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = item
      ? new MediaMetadata({
          title: displayName(item.name),
          artist: 'Keys Music',
          artwork: item.thumbnail ? [{ src: item.thumbnail }] : [],
        })
      : null;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => player.play()],
      ['pause', () => player.pause()],
      ['previoustrack', onPrev],
      ['nexttrack', onNext],
      ['seekbackward', (d) => player.step(-(d.seekOffset ?? stepSize))],
      ['seekforward', (d) => player.step(d.seekOffset ?? stepSize)],
      ['seekto', (d) => d.seekTime !== undefined && player.seek(d.seekTime)],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* action not supported */
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          /* ignore */
        }
      }
    };
  }, [item, player, stepSize, onNext, onPrev]);
}
