import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import type { QueueAction, QueueState } from '../lib/queue';
import { displayName, formatTime } from '../lib/format';
import { CloseIcon, DownIcon, MusicIcon, PlayIcon, RepeatIcon, ShuffleIcon, UpIcon, VideoIcon } from './Icons';

interface Props {
  queue: QueueState;
  dispatch: Dispatch<QueueAction>;
  title: string;
}

const nextRepeat = { off: 'all', all: 'one', one: 'off' } as const;
const repeatLabel = { off: 'Repeat off', all: 'Repeat all', one: 'Repeat one' } as const;

export function QueuePanel({ queue, dispatch, title }: Props) {
  const [filter, setFilter] = useState('');
  const currentRef = useRef<HTMLLIElement>(null);

  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return queue.items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !f || item.name.toLowerCase().includes(f));
  }, [queue.items, filter]);

  const currentIndex = queue.current;
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [currentIndex]);

  return (
    <aside className="queue" aria-label="Queue">
      <header className="queue-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            {queue.items.length} {queue.items.length === 1 ? 'item' : 'items'}
          </p>
        </div>
        <div className="queue-modes">
          <button
            type="button"
            className={`icon-button small${queue.repeat !== 'off' ? ' active' : ''}`}
            aria-label={repeatLabel[queue.repeat]}
            title={repeatLabel[queue.repeat]}
            onClick={() => dispatch({ type: 'setRepeat', repeat: nextRepeat[queue.repeat] })}
          >
            <RepeatIcon one={queue.repeat === 'one'} />
          </button>
          <button
            type="button"
            className={`icon-button small${queue.shuffle ? ' active' : ''}`}
            aria-label="Shuffle"
            aria-pressed={queue.shuffle}
            title="Shuffle"
            onClick={() => dispatch({ type: 'toggleShuffle' })}
          >
            <ShuffleIcon />
          </button>
        </div>
      </header>

      {queue.items.length > 8 && (
        <input
          className="queue-filter"
          type="search"
          placeholder="Filter"
          aria-label="Filter queue"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      )}

      {queue.items.length === 0 ? (
        <p className="queue-empty muted">Open a folder to fill the queue.</p>
      ) : (
        <ol className="queue-list">
          {visible.map(({ item, index }) => {
            const isCurrent = index === queue.current;
            return (
              <li key={item.id} ref={isCurrent ? currentRef : undefined} className={isCurrent ? 'current' : undefined}>
                <button
                  type="button"
                  className="queue-item"
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={() => dispatch({ type: 'play', index })}
                >
                  <span className="queue-icon">
                    {isCurrent ? <PlayIcon width={18} height={18} /> : item.kind === 'video' ? <VideoIcon width={18} height={18} /> : <MusicIcon width={18} height={18} />}
                  </span>
                  <span className="queue-name">{displayName(item.name)}</span>
                  {item.durationMs !== undefined && <span className="queue-duration">{formatTime(item.durationMs / 1000)}</span>}
                </button>
                <span className="queue-actions">
                  <button type="button" className="icon-button tiny" aria-label={`Move ${displayName(item.name)} up`} disabled={index === 0} onClick={() => dispatch({ type: 'move', from: index, to: index - 1 })}>
                    <UpIcon />
                  </button>
                  <button type="button" className="icon-button tiny" aria-label={`Move ${displayName(item.name)} down`} disabled={index === queue.items.length - 1} onClick={() => dispatch({ type: 'move', from: index, to: index + 1 })}>
                    <DownIcon />
                  </button>
                  <button type="button" className="icon-button tiny" aria-label={`Remove ${displayName(item.name)}`} onClick={() => dispatch({ type: 'remove', index })}>
                    <CloseIcon />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
