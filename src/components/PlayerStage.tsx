import { useCallback } from 'react';
import type { ReactNode } from 'react';
import type { MediaItem } from '../types';
import type { PlayerController } from '../player/PlayerController';
import { displayName } from '../lib/format';
import { MusicIcon } from './Icons';

interface Props {
  item: MediaItem | null;
  player: PlayerController;
  waiting: boolean;
  error: string | null;
  empty: ReactNode;
}

/**
 * One <video> element plays both audio and video, so the controls stay bound
 * to the same element across tracks. Audio gets an artwork card on top.
 */
export function PlayerStage({ item, player, waiting, error, empty }: Props) {
  // A stable callback that hands the element to the controller.
  const attachMedia = useCallback((el: HTMLVideoElement | null) => player.attach(el), [player]);
  return (
    <div className={`stage${item?.kind === 'audio' ? ' stage-audio' : ''}`}>
      <video
        ref={attachMedia}
        className="media"
        src={item?.src}
        playsInline
        preload="metadata"
        onClick={() => player.toggle()}
        onDoubleClick={(e) => {
          if (item?.kind === 'video') void e.currentTarget.closest('.player')?.requestFullscreen?.();
        }}
      />
      {item?.kind === 'audio' && (
        <div className="artwork" onClick={() => player.toggle()}>
          <div className="artwork-card">
            <MusicIcon width={72} height={72} />
          </div>
          <p className="artwork-title">{displayName(item.name)}</p>
        </div>
      )}
      {!item && <div className="stage-empty">{empty}</div>}
      {item && waiting && !error && <div className="spinner" aria-label="Loading" role="status" />}
      {item && error && (
        <div className="stage-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
