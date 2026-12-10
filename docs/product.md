# Product

## The problem

I keep music, recorded lectures and course videos in Google Drive folders. Drive's own
preview player is built for "check what this file is", not for "listen to this folder for an
hour":

- There is no queue. Each file opens on its own, so a folder of 40 lectures is 40 clicks.
- Seeking is coarse. Skipping back 5 seconds to re-hear a sentence means dragging a tiny
  scrubber and overshooting.
- Speed choices are a short fixed list (0.25x, 0.5x, 0.75x, 1x, 1.25x, 1.5x, 1.75x, 2x).
  1.1x or 1.35x, the speeds I actually want for lectures, are not on it.

## Who it is for

- **Learners** working through a folder of lecture or course videos who want 1.3x and quick
  "say that again" rewinds.
- **Listeners** who keep audio (music, podcasts, voice notes) in Drive and want a queue that
  plays through.
- **Me**, as a portfolio piece: a React + TypeScript app where the interesting part is
  interaction quality, not CRUD.

## What it is

Keys Music is a web app that links to a folder in your Google Drive, lists every audio and
video file in it as a queue, and plays them back to back in one player with custom controls:

1. **Step back / step forward** buttons with a chosen step size, hold-to-scrub with
   acceleration, and frame stepping when paused.
2. **A logarithmic speed slider** from 0.25x to 4x, where 1x sits in the middle and every
   equal slider distance is an equal *ratio* of speed.

The goal for both is that they feel smooth: no stutter, no jumping playhead, no audio pops.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Framework | React 19 + TypeScript + Vite | Showcase React (my day job is Angular). Vite for fast dev and a tiny static build. |
| Backend | None | Everything runs in the browser. Drive does the hosting; Google sign-in does the auth. Static hosting is free. |
| Drive access | Google Identity Services token flow, `drive.readonly` scope | "Link a folder" needs to list a folder's contents, which the narrower `drive.file` scope can't do. Trade-off in [design.md](design.md#scope-trade-off). |
| Streaming | Service worker adds the auth header to media range requests | `<video>` can't send headers, and Drive no longer accepts the token in the URL. This keeps native streaming and seeking. |
| One media element | A single `<video>` plays audio too | Controls bind to one element; no remount between audio and video tracks. |
| No sign-in demo | "Open local folder" source | Anyone (a recruiter, a reviewer) can try the controls without Google setup. |
| Speed range | 0.25x to 4x | Firefox mutes audio outside this range; Chrome and Safari support it fully. |

## What's next

- Google Picker as a second Drive path (`drive.file` scope, no verification needed).
- Subfolders as queue sections.
- Remember position per file (resume where I left off in a lecture).
- A-B loop for practising a section of a song.
- Waveform or thumbnail preview on the timeline.
