import { describe, expect, it } from 'vitest';
import { displayName, formatTime, naturalCompare, spokenTime } from './format';

describe('format', () => {
  it('formats times', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(75.9)).toBe('1:15');
    expect(formatTime(3725)).toBe('1:02:05');
    expect(formatTime(NaN)).toBe('0:00');
  });

  it('speaks times', () => {
    expect(spokenTime(751)).toBe('12 minutes 31 seconds');
    expect(spokenTime(3600)).toBe('1 hour');
    expect(spokenTime(0)).toBe('0 seconds');
    expect(spokenTime(61)).toBe('1 minute 1 second');
  });

  it('sorts names naturally', () => {
    const names = ['Lecture 10.mp4', 'Lecture 2.mp4', 'lecture 1.mp4'];
    expect([...names].sort(naturalCompare)).toEqual(['lecture 1.mp4', 'Lecture 2.mp4', 'Lecture 10.mp4']);
  });

  it('drops the extension for display', () => {
    expect(displayName('01 Intro.mp4')).toBe('01 Intro');
    expect(displayName('.hidden')).toBe('.hidden');
    expect(displayName('noext')).toBe('noext');
  });
});
