import { useEffect, useRef } from 'react';

export type ShortcutMap = Record<string, (e: KeyboardEvent) => void>;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'file'].includes(target.type);
  }
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

/**
 * Global shortcuts. Keys are matched as "Shift+ArrowLeft", "ArrowLeft", "k", "?".
 * Ignored while typing, and when a focused slider handles its own arrows.
 */
export function useKeyboardShortcuts(map: ShortcutMap) {
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  }, [map]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const combo = e.shiftKey && key.length > 1 ? `Shift+${key}` : key;
      const handler = mapRef.current[combo] ?? mapRef.current[key];
      if (!handler) return;
      // Let focused buttons keep Space/Enter.
      if ((key === ' ' || key === 'Enter') && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      handler(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
