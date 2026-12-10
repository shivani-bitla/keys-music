# Accessibility

## Keyboard

- Every control is reachable with `Tab` in visual order: source bar, stage, control bar,
  queue.
- Global shortcuts (see [design.md](design.md#keyboard-shortcuts)) don't fire while focus is
  in a text input, so typing a folder link never pauses playback.
- Focus is always visible: a 2 px outline with offset, never removed.
- The queue is a list of buttons; `Enter` plays the focused item.

## Screen readers

- **Speed slider:** `role="slider"`, `aria-label="Playback speed"`, `aria-valuemin="0.25"`,
  `aria-valuemax="4"`, `aria-valuenow` = the rate, and `aria-valuetext="1.25 times"`.
  Arrow keys, `PageUp`/`PageDown` (bigger steps), `Home` (0.25x) and `End` (4x) work as for
  any slider. The value announced is the speed, not the internal 0 to 1 position.
- **Timeline:** `role="slider"` with `aria-valuetext="12 minutes 31 seconds of 48 minutes"`.
- **Step buttons:** labelled with their size, e.g. "Back 5 seconds", and the label updates
  when the size changes.
- **Play button:** one button whose label switches between "Play" and "Pause".
- **Track changes** are announced through a polite live region: "Now playing: 02 Setup".
- **Errors** go to an `role="alert"` region.
- Icons are SVG with `aria-hidden`; the button carries the label.

## Contrast

- Text on the dark background meets WCAG AA (4.5:1); the accent on the background is used
  for large shapes and focus rings (3:1).
- State is never colour-only: the current queue item also has a ▶ icon and `aria-current`.

## Phone size

- Touch targets are at least 44 × 44 px; the slider thumbs have a larger invisible hit area.
- Sliders use pointer capture, so a drag keeps working when the finger drifts off the track,
  and `touch-action: none` on the tracks stops the page scrolling mid-drag.
- Text sizes in `rem` and layout that reflows to 320 px wide without horizontal scrolling.

## Motion

- `prefers-reduced-motion: reduce` turns off control fades and shortens the speed glide.
