export type MediaKind = 'audio' | 'video';
export type RepeatMode = 'off' | 'all' | 'one';

export interface MediaItem {
  /** Drive file id, or a generated id for local files. */
  id: string;
  name: string;
  kind: MediaKind;
  mimeType: string;
  /** What the media element loads. */
  src: string;
  durationMs?: number;
  thumbnail?: string;
  source: 'drive' | 'local';
}

/** The subset of HTMLMediaElement the pure logic needs, so tests can fake it. */
export interface SeekableMedia {
  currentTime: number;
  readonly duration: number;
  addEventListener(type: 'seeked', listener: () => void): void;
  removeEventListener(type: 'seeked', listener: () => void): void;
}

export function mediaKindOf(mimeType: string): MediaKind | null {
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  return null;
}
