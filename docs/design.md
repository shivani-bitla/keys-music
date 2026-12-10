# Design

How Keys Music is built: architecture, the Drive integration, the queue model and the
maths behind the custom controls. What the app does is in [features.md](features.md); how it
looks and feels is in [ux.md](ux.md).

## Architecture

```
┌──────────────────────────── Browser ────────────────────────────┐
│                                                                 │
│  React app                                   Service worker     │
│  ┌──────────────┐   list files    ┌───────┐  (public/sw.js)     │
│  │ SourceBar    │ ──────────────► │ Drive │                     │
│  │  Drive/Local │ ◄────────────── │ API   │ ◄── Range + Bearer ─┤
│  └──────┬───────┘   MediaItem[]   └───────┘                     │
│         ▼                                         ▲             │
│  ┌──────────────┐  src=/drive-stream/{id}         │             │
│  │ queue reducer│ ──────────► <video> ── GET ─────┘             │
│  └──────┬───────┘                ▲ │ events                     │
│         ▼                        │ ▼                            │
│  ┌──────────────────────────────────────────┐                   │
│  │ ControlBar                               │                   │
│  │  StepButton · Timeline · SpeedSlider     │                   │
│  │  (SeekScheduler, SpeedRamp, Stepper)     │                   │
│  └──────────────────────────────────────────┘                   │
└─────────────────────────────────────────────────────────────────┘
```

No backend. The build is static files: `index.html`, a JS bundle and `sw.js`.

### Folder layout

```
src/
  main.tsx, App.tsx, styles.css
  types.ts                  MediaItem, MediaKind, RepeatMode
  lib/                      pure logic, no React, fully unit tested
    speedScale.ts           slider position <-> playback rate (log scale, detents)
    speedRamp.ts            glides playbackRate toward a target
    seekScheduler.ts        coalesces seeks so rapid steps never stutter
    stepper.ts              step sizes, hold-to-repeat timing and acceleration
    queue.ts                queue reducer
    format.ts               time formatting, natural sort
    drive/
      folderId.ts           parse a folder URL or id
      driveApi.ts           list media files in a folder
      googleAuth.ts         Google Identity Services token client
      streamWorker.ts       register the service worker, answer token requests
    local/localFiles.ts     turn a picked local folder into MediaItems
  player/
    PlayerController.ts     owns the <video>, SeekScheduler and SpeedRamp; a tiny
                            external store React reads with useSyncExternalStore
  hooks/
    useHoldRepeat.ts        pointer/keyboard hold -> repeated actions
    useKeyboardShortcuts.ts
    useMediaSession.ts      OS media keys, lock screen controls
    usePersistentState.ts   localStorage-backed state (step size, recents)
  components/
    SourceBar, PlayerStage, ControlBar, Timeline, SpeedSlider, StepButton,
    QueuePanel, ShortcutsOverlay, Icons
public/
  sw.js                     the streaming service worker
```

### Rendering strategy

React renders coarse state only: paused, duration, target speed, volume, errors.
These come from `PlayerController` through `useSyncExternalStore`. The playhead,
buffered bar and current time are drawn by the `Timeline`'s own animation-frame loop,
which reads `player.getTime()` and writes `transform` and `textContent` directly.
`timeupdate` fires only about four times a second, so a playhead driven by it looks
choppy. Re-rendering React at 60 fps would work, but it's wasted work.

The rule: anything with a formula or timing lives in `lib/` as a pure function or a small
class with an injectable clock, so it can be tested without a browser.

## Media sources

Both sources produce the same shape, so the queue and player don't know where a file came
from:

```ts
type MediaKind = 'audio' | 'video';
interface MediaItem {
  id: string;          // Drive file id, or a generated id for local files
  name: string;
  kind: MediaKind;     // from the MIME type
  mimeType: string;
  src: string;         // what the <video> element loads
  durationMs?: number; // Drive gives this for video
  thumbnail?: string;
  source: 'drive' | 'local';
}
```

- **Local folder:** `<input type="file" webkitdirectory multiple>`. Filter by MIME type
  (`audio/*`, `video/*`), sort by name with natural ordering (`2.mp3` before `10.mp3`),
  `src = URL.createObjectURL(file)`. URLs are revoked when the queue is replaced.
- **Google Drive:** described next.

## Google Drive

### Sign-in

Google Identity Services (GIS) **token model** (`google.accounts.oauth2.initTokenClient`).
It returns a short-lived access token (1 hour) straight to the page; no client secret and
no backend. The client ID comes from `VITE_GOOGLE_CLIENT_ID` in `.env.local`, which is
git-ignored. A client ID is not a secret, but keeping it out of the repo means a fork
can't accidentally use mine.

When the token is about to expire (5 minutes left) or a request gets a 401, the app calls
`requestAccessToken({ prompt: '' })`, which refreshes silently while the Google session is
alive.

### Listing a folder

The user pastes a folder link (`https://drive.google.com/drive/folders/<id>?usp=...`) or
an id. `parseFolderId` accepts both, plus `open?id=` links.

```
GET https://www.googleapis.com/drive/v3/files
  q        = '<folderId>' in parents and trashed = false
             and (mimeType contains 'audio/' or mimeType contains 'video/')
  fields   = nextPageToken, files(id, name, mimeType, size, thumbnailLink,
             videoMediaMetadata(durationMillis))
  orderBy  = name_natural
  pageSize = 1000
  supportsAllDrives = true, includeItemsFromAllDrives = true
```

Pages are followed until `nextPageToken` is empty.

### Streaming: why a service worker

A `<video>` element can't send an `Authorization` header, and Drive stopped accepting
`?access_token=` in URLs in 2020. Two ways around it:

| Option | Seeking | Start time | Memory |
|---|---|---|---|
| Download the whole file with `fetch`, play a blob URL | After the download | Waits for the whole file | Whole file in memory |
| **Service worker adds the header** | Native range requests | Immediate | Streamed |

We use the service worker. The `<video>` loads `src="/drive-stream/<fileId>"`. The worker
intercepts that request and makes the real one:

```
GET https://www.googleapis.com/drive/v3/files/<fileId>?alt=media&supportsAllDrives=true
Authorization: Bearer <token>
Range: <copied from the browser's request, e.g. bytes=1048576->
```

Drive answers `206 Partial Content`, and the worker passes the response through untouched.
The browser keeps doing what it does best: buffering ahead, and asking for a new range when
you seek.

**Getting the token to the worker.** Service workers can be stopped at any time and lose
memory, so the worker doesn't keep the token as its only copy. On each stream request
without a token, it asks the page that made the request over a `MessageChannel`
(`{ type: 'token-request' }`), and the page replies with a fresh token. The page also pushes
the token whenever it changes. If the worker gets a 401 from Drive, it asks again once.

**First load.** A page isn't controlled by its service worker until the worker activates and
calls `clients.claim()`. The app waits for `navigator.serviceWorker.ready` and a controller
before it lets the user play a Drive file.

### Scope trade-off

| Scope | Can list a folder | Google review | Setup for the user |
|---|---|---|---|
| **`drive.readonly`** (chosen) | Yes | Restricted scope: verification and a security assessment before the app can be *public*. In "Testing" mode, up to 100 named test users work with no review. | Paste a folder link |
| `drive.file` + Google Picker | Only files the user picks | None | Pick files in Google's dialog (multi-select), needs an API key too |

`drive.readonly` gives the "link a folder" experience in the brief. It's right for a personal
tool and a portfolio demo where I add test users. For a public launch, the Picker path is the
fallback and is on the roadmap.

### Setup (one-time, by the owner)

1. Google Cloud console: create a project, enable the **Google Drive API**.
2. OAuth consent screen: External, Testing, add yourself as a test user, add the
   `.../auth/drive.readonly` scope.
3. Credentials: create an **OAuth client ID** (Web application). Authorized JavaScript
   origins: `http://localhost:5173` and the deployed URL. No redirect URI is needed for the
   token model.
4. Put the client ID in `.env.local` as `VITE_GOOGLE_CLIENT_ID=...` (and in the host's
   environment settings for deploys).

## Queue model

A reducer, so every change is a pure, testable transition:

```ts
interface QueueState {
  items: MediaItem[];
  current: number;        // index into items, -1 when empty
  repeat: 'off' | 'all' | 'one';
  shuffle: boolean;
  order: number[];        // play order; identity unless shuffle is on
}
type QueueAction =
  | { type: 'load'; items: MediaItem[] }
  | { type: 'play'; index: number }
  | { type: 'next' } | { type: 'prev' }
  | { type: 'ended' }                    // the element finished
  | { type: 'remove'; index: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'setRepeat'; repeat: RepeatMode }
  | { type: 'toggleShuffle' };
```

- `ended` with repeat `one` restarts, with `all` wraps, with `off` stops after the last item.
- `prev` follows the common convention: if more than 3 seconds into the track, restart it;
  otherwise go to the previous one. The player handles the 3-second check and dispatches
  `prev` only when it should change track.
- Shuffle builds `order` with a seeded Fisher-Yates that keeps the current item first, so
  turning shuffle on never interrupts what's playing.
- `remove` and `move` keep `current` pointing at the same item.

## Step back / step forward

### Behaviour

| Input | Action |
|---|---|
| Click | Step by the chosen size (default **5 s**). |
| Press and hold | After **350 ms**, repeat every **90 ms**, and the step grows: x1 for the first second held, x2 after 1 s, x4 after 2 s, x8 after 3 s (cap). A held 5 s step scrubs ~55 s/s at first and ~440 s/s at full speed. |
| Paused + `,` / `.` | Frame step: 1/30 s. |
| Step size menu | 1 s · 5 s · 10 s · 30 s, remembered in `localStorage`. |

Targets are clamped to `[0, duration - 0.05]`, so stepping forward near the end doesn't fire
`ended` and skip the track by accident.

### Smoothness: the seek scheduler

Setting `currentTime` starts an async seek. If you set it again before the first seek is
done, browsers either cancel and restart (wasted network for Drive streams) or queue them,
and the picture stutters as each one lands. Held steps fire every 90 ms, faster than a Drive
seek completes.

`SeekScheduler` fixes this:

```
target   = latest requested time (what the UI shows)
inFlight = is the element currently seeking?

request(t):  target = t
             if !inFlight: inFlight = true; element.currentTime = t
on 'seeked': if element.currentTime != target: element.currentTime = target  (still in flight)
             else inFlight = false
```

Only the latest target matters, intermediate ones are dropped, and there's at most one seek
in flight. Each step is relative to `target`, not to `element.currentTime`, so five quick
clicks always move exactly 25 seconds even if the element hasn't caught up.

The **timeline shows `target` while a seek is pending**, so the playhead moves the instant
you click instead of jumping back to the old time and then forward.

## Speed slider (logarithmic)

### The mapping

A linear slider from 0.25x to 4x puts 1x at 20% of its width and gives 0.25x to 1x (the
range where small changes matter) only a fifth of the track. On a log scale every equal
distance is an equal ratio:

```
rate(t) = min * (max / min) ^ t          t in [0, 1]
t(rate) = ln(rate / min) / ln(max / min)

min = 0.25, max = 4   =>   rate(t) = 0.25 * 16^t
```

| Slider position t | 0 | 0.25 | 0.5 | 0.625 | 0.75 | 1 |
|---|---|---|---|---|---|---|
| Speed | 0.25x | 0.5x | **1x** | 1.41x | 2x | 4x |

1x is exactly in the middle, 0.5x and 2x are equally far from it, and doubling the speed is
always a quarter of the track.

### Detents

Common speeds act as soft magnets: 0.5x, 0.75x, 1x, 1.25x, 1.5x, 2x, 3x. While dragging, if
the pointer is within **±1.5% of the track** of a detent, the value snaps to it. Holding
`Alt` turns snapping off for fine control. Detents are drawn as ticks under the track.

### Fine steps

Keyboard `[` and `]` (and the arrow keys when the slider has focus) move by 1/32 of the
track: `16^(1/32) ≈ 1.09`, a 9% change per press. `Shift` uses 1/128 (about 2%).
Double-click the thumb, or press `=`, to reset to 1x. The mouse wheel over the slider moves
by 1/64.

### Smoothness: the speed ramp

Jumping `playbackRate` from 1x to 2x in one frame sounds like a click. `SpeedRamp` glides the
**applied** rate toward the **target** rate in log space, once per animation frame:

```
log r  +=  (log target - log r) * (1 - e^(-dt / τ))      τ = 80 ms
```

- Log space means 1x→2x and 2x→4x take the same time, matching how the slider feels.
- `1 - e^(-dt/τ)` makes it frame-rate independent: 60 Hz and 120 Hz screens glide the same.
- The rate is written to the element only when it changes by more than 0.5%, and the ramp
  stops (no more frames) once it is within 0.1% of the target. ~95% of the change is done
  in 240 ms.
- `preservesPitch = true`, so faster speech stays at the right pitch.

### Pointer handling

The slider is a custom component, not `<input type="range">`, so it can draw detents, use
the log mapping and capture the pointer:

- `pointerdown` on the track jumps to that position and calls `setPointerCapture`, so the
  drag keeps working when the pointer leaves the slider.
- `pointermove` events are coalesced to one update per animation frame.
- The thumb position is set with `transform: translateX(...)` (compositor only, no layout).
- It still exposes `role="slider"`, `aria-valuemin/max/now` and `aria-valuetext="1.25x"`.

## Timeline

Same pointer pattern as the speed slider. Shows played, buffered (from `element.buffered`)
and a hover time tooltip. While dragging it previews the time and seeks through the
`SeekScheduler`, so a long drag over a Drive file sends one seek at a time.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` / `K` | Play / pause |
| `←` / `J` | Step back |
| `→` / `L` | Step forward |
| `Shift` + `←` / `→` | Step 30 s |
| `,` / `.` | Frame back / forward (paused) |
| `[` / `]` | Slower / faster |
| `=` | Reset speed to 1x |
| `N` / `P` | Next / previous track |
| `M` | Mute |
| `F` | Fullscreen (video) |

Shortcuts are ignored while typing in an input.

## Media Session

`navigator.mediaSession` sets title and artwork, and handles `play`, `pause`,
`previoustrack`, `nexttrack`, `seekbackward`, `seekforward` and `seekto`, so headphone
buttons and the lock screen work. `seekbackward`/`seekforward` use the chosen step size.

## Testing

- **Unit (Vitest):** `speedScale`, `speedRamp` (fake clock), `seekScheduler` (fake media
  element), `stepper`, `queue`, `folderId`, `driveApi` (mocked `fetch`), `format`.
- **Component (Testing Library):** speed slider keyboard and ARIA values, step buttons call
  the player, queue panel selects a track.
- The service worker and real Drive calls are tested by hand (checklist in
  [how-we-work.md](how-we-work.md)).
