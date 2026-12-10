import type { SeekableMedia } from '../types';

/**
 * Keeps at most one seek in flight on a media element.
 *
 * Every request replaces the target. If the element is idle the seek starts at
 * once; otherwise it waits for 'seeked' and then jumps straight to the latest
 * target, dropping the ones in between. Held step buttons fire faster than a
 * Drive stream can seek, so without this the picture stutters as each stale
 * seek lands.
 */
export class SeekScheduler {
  private target: number | null = null;
  private issued: number | null = null;
  private listeners = new Set<() => void>();

  constructor(private readonly media: SeekableMedia) {
    media.addEventListener('seeked', this.onSeeked);
  }

  /** The time the user asked for while a seek is pending, else null. */
  get pendingTarget(): number | null {
    return this.target;
  }

  /** Where the playhead is, or will be once pending seeks land. */
  get effectiveTime(): number {
    return this.target ?? this.media.currentTime;
  }

  request(time: number): void {
    const duration = Number.isFinite(this.media.duration) ? this.media.duration : Infinity;
    this.target = Math.min(Math.max(0, time), duration);
    if (this.issued === null) this.issue();
    this.emit();
  }

  /** Step relative to where the user is going, not where the element is. */
  step(seconds: number, endGuard = 0.05): void {
    const duration = this.media.duration;
    const max = Number.isFinite(duration) ? Math.max(0, duration - endGuard) : Infinity;
    this.request(Math.min(this.effectiveTime + seconds, max));
  }

  /** Forget pending work, e.g. when a new source loads. */
  reset(): void {
    this.target = null;
    this.issued = null;
    this.emit();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    this.media.removeEventListener('seeked', this.onSeeked);
    this.listeners.clear();
  }

  private issue(): void {
    this.issued = this.target;
    if (this.target !== null) this.media.currentTime = this.target;
  }

  private onSeeked = (): void => {
    if (this.issued === null) return; // a seek we didn't start
    if (this.target !== null && this.target !== this.issued) {
      this.issue();
      return;
    }
    this.target = null;
    this.issued = null;
    this.emit();
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
