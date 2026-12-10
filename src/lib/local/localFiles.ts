import type { MediaItem } from '../../types';
import { mediaKindOf } from '../../types';
import { naturalCompare } from '../format';

const EXTENSION_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg',
  oga: 'audio/ogg', opus: 'audio/opus', flac: 'audio/flac', weba: 'audio/webm',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska',
  ogv: 'video/ogg',
};

/** Some systems leave File.type empty; fall back to the extension. */
export function guessMimeType(file: Pick<File, 'name' | 'type'>): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TYPES[ext] ?? '';
}

let counter = 0;

export function filesToMediaItems(
  files: Iterable<File>,
  createUrl: (file: File) => string = (f) => URL.createObjectURL(f),
): MediaItem[] {
  const items: MediaItem[] = [];
  for (const file of files) {
    const mimeType = guessMimeType(file);
    const kind = mediaKindOf(mimeType);
    if (!kind) continue;
    items.push({
      id: `local-${++counter}`,
      name: file.webkitRelativePath ? file.webkitRelativePath.split('/').pop()! : file.name,
      kind,
      mimeType,
      src: createUrl(file),
      source: 'local',
    });
  }
  return items.sort((a, b) => naturalCompare(a.name, b.name));
}

export function revokeLocalUrls(items: MediaItem[]): void {
  for (const item of items) if (item.source === 'local') URL.revokeObjectURL(item.src);
}
