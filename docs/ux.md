# UX

## Layout

Desktop (≥ 900 px wide):

```
┌───────────────────────────────────────────────────────────────────────┐
│ ♫ Keys Music     [ Paste a Drive folder link........ ] [Open]          │
│                  [Sign in with Google]   [Open local folder]           │
├─────────────────────────────────────────────┬─────────────────────────┤
│                                             │ Queue · 24 items  🔍     │
│                                             │ ▶ 01 Intro.mp4   12:04   │
│              PLAYER STAGE                   │   02 Setup.mp4   18:40   │
│        (video, or audio artwork card)       │   03 Theme.mp3    3:12   │
│                                             │   ...                    │
│                                             │                          │
├─────────────────────────────────────────────┤ [repeat] [shuffle]       │
│ ━━━━━━━━━━━━━━━●───────────────── 12:31 / 48:02                       │
│ ⏮  ⟲5  ▶  5⟳  ⏭    speed ─┼──┼──●──┼──┼─  1.25x     🔊 ───●──   ⛶   │
└─────────────────────────────────────────────┴─────────────────────────┘
```

Phone (< 900 px): source bar collapses into one row with a menu, the stage is full width,
the control bar sticks to the bottom, and the queue sits below the stage.

## Flows

**First visit, no setup.** The empty stage explains the two sources with two buttons. "Open
local folder" works immediately. "Sign in with Google" is disabled with a short note when no
client ID is configured, instead of failing later.

**Drive.** Sign in → paste link → Open → the queue fills and the first item is selected but
not auto-played (autoplay with sound is blocked by browsers until the user interacts, and
starting a lecture without asking is rude). Press play.

**Error states.** Every failure names the fix:
- Not a folder link: "That doesn't look like a Drive folder link."
- Folder empty of media: "No audio or video files in this folder."
- 403/404: "Drive says you don't have access to this folder."
- Token expired mid-play: refreshes silently; if that fails, a "Sign in again" banner,
  playback position kept.
- Unsupported codec (e.g. some `.mkv`): the item is marked "Can't play in this browser" and
  the queue moves on.

## Design decisions

- **Dark, calm theme.** It's a media app; the content should be the brightest thing on the
  screen. Accent colour only on the playhead, the speed thumb and the current queue item.
- **Speed shown as text next to the slider** ("1.25x"), updating live while dragging, with
  tabular numbers so it doesn't jiggle.
- **Detents are visible** as small ticks, so the snap never feels like a bug.
- **Step buttons show their size** (⟲5 / 5⟳) so the step size is never a guess.
- **Optimistic playhead.** The timeline moves the moment you step, before the seek lands.
- **Controls never hide on audio.** On video they fade after 2.5 s of no pointer movement
  while playing, and return on any movement or key press.
- **Motion respects `prefers-reduced-motion`**: no fades, and the speed ramp is shortened.

## Screenshots

Test media only (generated test pattern and tones; the Drive run used mocked Drive responses).

**Drive folder, video playing**

![Video from a Drive folder](screenshots/drive-video.png)

**Audio track**

![Audio artwork card](screenshots/audio.png)

**Phone**

<img src="screenshots/phone.png" alt="Phone layout" width="300">
