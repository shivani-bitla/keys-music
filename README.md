# Keys Music

**Play a Google Drive folder of audio and video as a queue, with custom controls built to feel smooth.**

React 19 · TypeScript · Vite · Vitest · Google Identity Services · Drive API v3 · Service Worker

![Keys Music playing a video from a Drive folder](docs/screenshots/drive-video.png)

## What it does

- **Link a Drive folder** and every audio and video file in it becomes the queue, in natural
  order (`Lecture 2` before `Lecture 10`). Files stream with full seeking; nothing is
  downloaded first.
- **Or open a local folder**, no sign-in needed, to try the player straight away.
- **Step back / forward** by 1, 5, 10 or 30 seconds. Hold to scrub, accelerating x2, x4, x8
  the longer you hold. Frame-by-frame with `,` and `.` when paused.
- **Logarithmic speed slider**, 0.25x to 4x with 1x in the centre: equal distances are equal
  ratios. Soft snaps at common speeds, fine keyboard steps, and the speed *glides* to its new
  value instead of jumping. Pitch is preserved.
- Queue with repeat, shuffle, reorder and filter; media keys and lock screen controls; full
  keyboard support (`?` lists the shortcuts); works on phones.

## How the smooth parts work

| Problem | Fix | Code |
|---|---|---|
| A linear 0.25x to 4x slider puts 1x at 20% | `rate = 0.25 * 16^t`, so 1x is at the centre | [`speedScale.ts`](src/lib/speedScale.ts) |
| Jumping `playbackRate` clicks | Exponential glide in log space, frame-rate independent | [`speedRamp.ts`](src/lib/speedRamp.ts) |
| Rapid steps stutter and don't add up | One seek in flight, always to the latest target; UI shows the target | [`seekScheduler.ts`](src/lib/seekScheduler.ts) |
| `timeupdate` is 4 Hz, so the playhead jumps | rAF loop writes `transform` directly, outside React | [`Timeline.tsx`](src/components/Timeline.tsx) |
| `<video>` can't send an auth header to Drive | Service worker adds it and forwards `Range`, so streaming and seeking stay native | [`sw.js`](public/sw.js) |

The full design, including the maths and trade-offs, is in [docs/design.md](docs/design.md).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 60+ unit and component tests
npm run build
```

"Open local folder" works with no setup. For Google Drive, add a client ID:

1. In [Google Cloud console](https://console.cloud.google.com/), create a project and enable
   the **Google Drive API**.
2. Set up the **OAuth consent screen** (External, Testing) and add yourself as a test user.
3. Create an **OAuth client ID** of type *Web application*. Add `http://localhost:5173` (and
   your deployed URL) to *Authorized JavaScript origins*.
4. `cp .env.example .env.local` and set `VITE_GOOGLE_CLIENT_ID`.

The app asks for the read-only Drive scope. It runs entirely in the browser: no backend, and
the access token never leaves your machine except to call Google.

## Docs

| | |
|---|---|
| [product.md](docs/product.md) | The problem, users, decisions and what's next |
| [features.md](docs/features.md) | What it does |
| [design.md](docs/design.md) | Architecture, Drive streaming, queue model, control maths |
| [ux.md](docs/ux.md) | Layout, flows, design decisions, screenshots |
| [accessibility.md](docs/accessibility.md) | Keyboard, screen readers, contrast, phone size |
| [snippets.md](docs/snippets.md) | Code worth remembering, and why |
| [interview.md](docs/interview.md) | Interview questions and answers based on this code |
| [how-we-work.md](docs/how-we-work.md) | Approach, manual test checklist and log |

## Project layout

```
src/lib/          pure logic (speed scale, ramp, seek scheduler, queue, Drive API), unit tested
src/player/       PlayerController: the media element + smoothing, as an external store
src/hooks/        hold-to-repeat, keyboard shortcuts, media session, persisted state
src/components/   SourceBar, PlayerStage, ControlBar, Timeline, SpeedSlider, StepButton, QueuePanel
public/sw.js      streaming service worker for Drive
docs/             design and notes
```

## License

MIT
