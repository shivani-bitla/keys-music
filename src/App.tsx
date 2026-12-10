import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { PlayerController } from './player/PlayerController';
import { initialQueue, isLastInOrder, queueReducer } from './lib/queue';
import { revokeLocalUrls } from './lib/local/localFiles';
import { BIG_STEP, DEFAULT_STEP, isStepSize } from './lib/stepper';
import type { StepSize } from './lib/stepper';
import { nudgeRate } from './lib/speedScale';
import { displayName } from './lib/format';
import { readStored, usePersistentState } from './hooks/usePersistentState';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useMediaSession } from './hooks/useMediaSession';
import type { MediaItem } from './types';
import { SourceBar } from './components/SourceBar';
import { PlayerStage } from './components/PlayerStage';
import { ControlBar } from './components/ControlBar';
import { QueuePanel } from './components/QueuePanel';
import { ShortcutsOverlay } from './components/ShortcutsOverlay';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
/** Restart the track instead of going back when this far in, in seconds. */
const PREV_RESTART_AFTER = 3;
const IDLE_HIDE_MS = 2500;

export default function App() {
  const [player] = useState(
    () =>
      new PlayerController({
        rate: readStored('keys-music:rate', 1, isNumber),
        volume: readStored('keys-music:volume', 1, isNumber),
        muted: readStored('keys-music:muted', false, isBool),
      }),
  );
  const state = useSyncExternalStore(player.subscribe, player.getSnapshot);
  const [queue, dispatch] = useReducer(queueReducer, initialQueue);
  const [title, setTitle] = useState('Queue');
  const [error, setError] = useState<string | null>(null);
  const [stepSize, setStepSize] = usePersistentState<StepSize>('keys-music:step', DEFAULT_STEP, isStepSize);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [idle, setIdle] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const autoplayNext = useRef(false);

  const item: MediaItem | null = queue.items[queue.current] ?? null;

  // Persist speed and volume.
  useEffect(() => {
    try {
      localStorage.setItem('keys-music:rate', JSON.stringify(state.rate));
      localStorage.setItem('keys-music:volume', JSON.stringify(state.volume));
      localStorage.setItem('keys-music:muted', JSON.stringify(state.muted));
    } catch {
      /* ignore */
    }
  }, [state.rate, state.volume, state.muted]);

  // Track changes: autoplay when the change came from playback or the user, announce it.
  useEffect(() => {
    if (!item) return;
    document.title = `${displayName(item.name)} · Keys Music`;
    if (autoplayNext.current) player.play();
  }, [item, player]);

  const loadItems = useCallback((items: MediaItem[], name: string) => {
    revokeLocalUrls(queue.items);
    autoplayNext.current = false;
    setTitle(name);
    dispatch({ type: 'load', items });
  }, [queue.items]);

  const next = useCallback(() => {
    autoplayNext.current = !player.getSnapshot().paused;
    dispatch({ type: 'next' });
  }, [player]);

  const prev = useCallback(() => {
    if (player.getTime() > PREV_RESTART_AFTER) {
      player.restart();
      return;
    }
    autoplayNext.current = !player.getSnapshot().paused;
    dispatch({ type: 'prev' });
  }, [player]);

  // What happens when a track finishes.
  useEffect(() => {
    return player.setEndedHandler(() => {
      if (queue.repeat === 'one') {
        player.restart();
        player.play();
        return;
      }
      if (queue.repeat === 'off' && isLastInOrder(queue)) return;
      autoplayNext.current = true;
      dispatch({ type: 'ended' });
    });
  }, [player, queue]);

  // An unplayable file in the middle of a playing queue: move on.
  useEffect(() => {
    if (!state.error || !autoplayNext.current || isLastInOrder(queue)) return;
    const timer = window.setTimeout(() => dispatch({ type: 'next' }), 1500);
    return () => window.clearTimeout(timer);
  }, [state.error, queue]);

  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void playerRef.current?.requestFullscreen?.();
  }, []);

  const canPlay = item !== null;
  const shortcuts = useMemo(
    () => ({
      ' ': () => player.toggle(),
      k: () => player.toggle(),
      ArrowLeft: () => player.step(-stepSize),
      j: () => player.step(-stepSize),
      ArrowRight: () => player.step(stepSize),
      l: () => player.step(stepSize),
      'Shift+ArrowLeft': () => player.step(-BIG_STEP),
      'Shift+ArrowRight': () => player.step(BIG_STEP),
      ',': () => player.stepFrame(-1),
      '.': () => player.stepFrame(1),
      '[': () => player.setRate(nudgeRate(player.getSnapshot().rate, -1)),
      ']': () => player.setRate(nudgeRate(player.getSnapshot().rate, 1)),
      '=': () => player.setRate(1),
      n: next,
      p: prev,
      m: () => player.toggleMute(),
      f: () => item?.kind === 'video' && fullscreen(),
      '?': () => setShowShortcuts((s) => !s),
    }),
    [player, stepSize, next, prev, item, fullscreen],
  );
  useKeyboardShortcuts(shortcuts);
  useMediaSession(item, player, stepSize, next, prev);

  // Fade controls over a playing video after a moment of no input.
  const hideControls = item?.kind === 'video' && !state.paused && idle;
  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), IDLE_HIDE_MS);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_HIDE_MS);
    };
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, []);

  return (
    <div className="app">
      <SourceBar onLoad={loadItems} onError={setError} />
      {error && (
        <div className="banner" role="alert">
          {error}
          <button type="button" className="button ghost" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}
      <main className="layout">
        <section className={`player${hideControls ? ' controls-hidden' : ''}`} ref={playerRef} aria-label="Player">
          <PlayerStage
            item={item}
            player={player}
            waiting={state.waiting}
            error={state.error}
            empty={
              <>
                <h1>Your Drive, as a playlist.</h1>
                <p>
                  Link a Google Drive folder, or open a folder on this computer. Every audio and video file becomes the
                  queue.
                </p>
                <p className="muted">
                  Press <kbd>?</kbd> for keyboard shortcuts.
                </p>
              </>
            }
          />
          <ControlBar
            player={player}
            state={state}
            stepSize={stepSize}
            onStepSize={setStepSize}
            onPrev={prev}
            onNext={next}
            canPlay={canPlay}
            isVideo={item?.kind === 'video'}
            onFullscreen={fullscreen}
          />
        </section>
        <QueuePanel
          queue={queue}
          dispatch={(action) => {
            if (action.type === 'play') {
              autoplayNext.current = true;
              if (action.index === queue.current) player.play();
            }
            dispatch(action);
          }}
          title={title}
        />
      </main>
      <div className="visually-hidden" aria-live="polite">
        {item ? `Now playing: ${displayName(item.name)}` : ''}
      </div>
      <ShortcutsOverlay open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}
