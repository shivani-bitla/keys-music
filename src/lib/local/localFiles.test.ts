import { describe, expect, it } from 'vitest';
import { filesToMediaItems, guessMimeType } from './localFiles';

const file = (name: string, type = '') => new File(['x'], name, { type });

describe('local files', () => {
  it('guesses a MIME type from the extension when the browser gives none', () => {
    expect(guessMimeType(file('a.MP3'))).toBe('audio/mpeg');
    expect(guessMimeType(file('a.webm', 'video/webm'))).toBe('video/webm');
    expect(guessMimeType(file('notes.txt'))).toBe('');
  });

  it('keeps only media, sorted naturally', () => {
    const items = filesToMediaItems(
      [file('10.mp3'), file('notes.txt', 'text/plain'), file('2.mp4', 'video/mp4'), file('1.wav')],
      (f) => `blob:${f.name}`,
    );
    expect(items.map((i) => [i.name, i.kind])).toEqual([
      ['1.wav', 'audio'],
      ['2.mp4', 'video'],
      ['10.mp3', 'audio'],
    ]);
    expect(items[0]!.src).toBe('blob:1.wav');
  });
});
