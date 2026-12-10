import { useEffect, useRef } from 'react';

const SHORTCUTS: [string, string][] = [
  ['Space / K', 'Play / pause'],
  ['← / J', 'Step back'],
  ['→ / L', 'Step forward'],
  ['Shift + ← / →', 'Step 30 seconds'],
  [', / .', 'Frame back / forward (pauses)'],
  ['[ / ]', 'Slower / faster'],
  ['=', 'Reset speed to 1x'],
  ['N / P', 'Next / previous track'],
  ['M', 'Mute'],
  ['F', 'Fullscreen (video)'],
  ['?', 'This list'],
];

export function ShortcutsOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);
  return (
    <dialog ref={ref} className="shortcuts" onClose={onClose} aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title">Keyboard shortcuts</h2>
      <dl>
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys}>
            <dt>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="button" onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}
