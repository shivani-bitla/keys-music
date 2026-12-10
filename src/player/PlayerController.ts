import { SeekScheduler } from '../lib/seekScheduler';
import { SpeedRamp } from '../lib/speedRamp';
import { FRAME_STEP } from '../lib/stepper';
import { clamp, MAX_RATE, MIN_RATE } from '../lib/speedScale';

export interface PlayerSnapshot {
  paused: boolean;
  duration: number;
  /** Target speed: what the slider shows. The element glides toward it. */
  rate: number;
  volume: number;
  muted: boolean;
  waiting: boolean;
  error: string | null;
  hasSource: boolean;
}

const initial: PlayerSnapshot = {
  paused: true,
  duration: NaN,
  rate: 1,
  volume: 1,
  muted: false,
  waiting: false,
  error: null,
  hasSource: false,
};

/**
 * Owns the one media element and everything that makes the controls smooth:
 * a SeekScheduler (one seek in flight, optimistic time) and a SpeedRamp (rate
 * glides in log space). React reads coarse state through subscribe/getSnapshot
 * (useSyncExternalStore); the timeline reads getTime() every animation frame
 * and writes the DOM itself, so playback never re-renders React at 60 fps.
 */
export class PlayerController {
  private media: HTMLMediaElement | null = null;
  private seeker: SeekScheduler | null = null;
  private ramp: SpeedRamp | null = null;
  private snapshot: PlayerSnapshot = initial;
  private listeners = new Set<() => void>();
  private detach: (() => void) | null = null;
  private onEnded: (() => void) | null = null;

  constructor(prefs: { rate?: number; volume?: number; muted?: boolean } = {}) {
    this.snapshot = {
      ...initial,
      rate: clamp(prefs.rate ?? 1, MIN_RATE, MAX_RATE),
      volume: clamp(prefs.volume ?? 1, 0, 1),
      muted: prefs.muted ?? false,
    };
  }

  // ---- store -----------------------------------------------------------
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): PlayerSnapshot => this.snapshot;

  private update(patch: Partial<PlayerSnapshot>): void {
    const next = { ...this.snapshot, ...patch };
    const changed = (Object.keys(patch) as (keyof PlayerSnapshot)[]).some(
      (k) => !Object.is(next[k], this.snapshot[k]),
    );
    if (!changed) return;
    this.snapshot = next;
    for (const listener of this.listeners) listener();
  }

  /** Set what happens when a track finishes; returns a cleanup. */
  setEndedHandler(handler: () => void): () => void {
    this.onEnded = handler;
    return () => {
      if (this.onEnded === handler) this.onEnded = null;
    };
  }

  // ---- element -----------------------------------------------------------
  /** Ref callback target. Pass null to detach. */
  attach = (media: HTMLMediaElement | null): void => {
    if (media === this.media) return;
    this.detach?.();
    this.media = media;
    if (!media) return;

    media.preservesPitch = true;
    media.volume = this.snapshot.volume;
    media.muted = this.snapshot.muted;
    media.defaultPlaybackRate = this.snapshot.rate;
    media.playbackRate = this.snapshot.rate;

    const seeker = new SeekScheduler(media);
    const ramp = new SpeedRamp((r) => {
      media.playbackRate = r;
    }, this.snapshot.rate, { tau: prefersReducedMotion() ? 30 : 80 });
    this.seeker = seeker;
    this.ramp = ramp;

    const on = <K extends keyof HTMLMediaElementEventMap>(type: K, fn: () => void) => {
      media.addEventListener(type, fn);
      return () => media.removeEventListener(type, fn);
    };
    const offs = [
      on('play', () => this.update({ paused: false })),
      on('pause', () => this.update({ paused: true, waiting: false })),
      on('playing', () => this.update({ waiting: false })),
      on('waiting', () => this.update({ waiting: true })),
      on('durationchange', () => this.update({ duration: media.duration })),
      on('volumechange', () => this.update({ volume: media.volume, muted: media.muted })),
      on('loadstart', () => {
        seeker.reset();
        this.update({ error: null, duration: NaN, hasSource: Boolean(media.currentSrc || media.src) });
      }),
      on('loadedmetadata', () => {
        // A new source resets playbackRate to defaultPlaybackRate; keep the user's speed.
        ramp.jumpTo(this.snapshot.rate);
        this.update({ duration: media.duration });
      }),
      on('ended', () => this.onEnded?.()),
      on('error', () => this.update({ error: describeMediaError(media.error), waiting: false })),
    ];
    this.detach = () => {
      offs.forEach((off) => off());
      seeker.dispose();
      ramp.stop();
      this.seeker = null;
      this.ramp = null;
      this.detach = null;
    };
  };

  get element(): HTMLMediaElement | null {
    return this.media;
  }

  // ---- time ----------------------------------------------------------------
  /** The playhead the UI should show: the pending seek target, else currentTime. */
  getTime(): number {
    return this.seeker?.effectiveTime ?? 0;
  }

  /** End of the buffered range that contains the playhead, in seconds. */
  getBufferedEnd(): number {
    const media = this.media;
    if (!media) return 0;
    const t = media.currentTime;
    for (let i = 0; i < media.buffered.length; i++) {
      if (media.buffered.start(i) <= t + 0.5 && t <= media.buffered.end(i)) return media.buffered.end(i);
    }
    return 0;
  }

  subscribeSeeks(listener: () => void): () => void {
    return this.seeker?.subscribe(listener) ?? (() => {});
  }

  // ---- actions ---------------------------------------------------------------
  play(): void {
    void this.media?.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') return;
      this.update({ error: 'Playback failed to start.' });
    });
  }

  pause(): void {
    this.media?.pause();
  }

  toggle(): void {
    if (!this.media) return;
    if (this.media.paused) this.play();
    else this.pause();
  }

  /** Relative step from where the user is heading (rapid clicks add up exactly). */
  step(seconds: number): void {
    this.seeker?.step(seconds);
  }

  /** One frame back or forward; pauses first so frames are meaningful. */
  stepFrame(direction: 1 | -1): void {
    if (!this.media) return;
    if (!this.media.paused) this.pause();
    this.seeker?.step(direction * FRAME_STEP);
  }

  seek(time: number): void {
    this.seeker?.request(time);
  }

  restart(): void {
    this.seek(0);
  }

  setRate(rate: number): void {
    const r = clamp(rate, MIN_RATE, MAX_RATE);
    this.update({ rate: r });
    if (this.media) this.media.defaultPlaybackRate = r;
    this.ramp?.setTarget(r);
  }

  setVolume(volume: number): void {
    const v = clamp(volume, 0, 1);
    if (this.media) {
      this.media.volume = v;
      if (v > 0 && this.media.muted) this.media.muted = false;
    } else this.update({ volume: v });
  }

  toggleMute(): void {
    if (this.media) this.media.muted = !this.media.muted;
    else this.update({ muted: !this.snapshot.muted });
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function describeMediaError(error: MediaError | null): string {
  if (!error) return "Can't play this file.";
  switch (error.code) {
    case MediaError.MEDIA_ERR_NETWORK:
      return 'Network error while loading this file.';
    case MediaError.MEDIA_ERR_DECODE:
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "Can't play this file in this browser.";
    default:
      return "Can't play this file.";
  }
}
