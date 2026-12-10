# Features

What Keys Music does. How each part works is in [design.md](design.md).

## Sources

- **Google Drive folder.** Sign in with Google, paste a folder link, and every audio and
  video file in it becomes the queue, in natural name order (`Lecture 2` before
  `Lecture 10`). Files stream; nothing is downloaded first.
- **Local folder.** Pick a folder on your computer and play it the same way. No sign-in, so
  anyone can try the player.
- Recently opened Drive folders are remembered (name and id only) for one-click reopening.

## Queue

- Audio and video in one list, each with its type icon, duration (when known) and
  thumbnail (Drive videos).
- Click to play. The current item is highlighted and scrolled into view.
- Plays through automatically. Repeat: off, all, one. Shuffle that never interrupts the
  current track.
- Remove an item, or move it up or down.
- Filter box to find a file in a long folder.

## Player

- One stage for both: video shows the picture, audio shows a large artwork card with the
  file name.
- Play / pause, previous / next (previous restarts the track if you're more than 3 s in).
- Timeline with buffered range, hover time preview and smooth dragging.
- Volume and mute, remembered between visits.
- Fullscreen for video.
- OS media keys, headphone buttons and lock screen controls.

## Custom controls

### Step back / step forward

- Click to jump by the step size: 1 s, 5 s (default), 10 s or 30 s.
- Hold to scrub: repeats after a short delay and speeds up the longer you hold.
- Frame by frame when paused (`,` and `.`).
- Rapid clicks add up exactly (5 clicks of 5 s = 25 s) and the playhead moves instantly,
  even while a Drive stream is still seeking.

### Logarithmic speed slider

- 0.25x to 4x with 1x in the centre. Equal distances are equal ratios: 0.5x and 2x are the
  same distance from 1x.
- Soft snap to 0.5x, 0.75x, 1x, 1.25x, 1.5x, 2x and 3x; hold `Alt` for free movement.
- Fine steps with `[` `]` (about 9%) or `Shift` for about 2%.
- Double-click or `=` to reset to 1x.
- Speed changes glide over a fraction of a second instead of jumping, and voices keep
  their pitch.
- The speed is kept when the next track starts.

## Keyboard

Full list in [design.md](design.md#keyboard-shortcuts) and in the app's `?` overlay.
