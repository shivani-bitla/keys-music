# How we work

## Approach

1. **Write the design first.** Product, features, UX, accessibility and the technical design
   are written before code, so the hard parts (streaming with auth, smooth seeking, the speed
   curve) are thought through on paper.
2. **Pure logic in `src/lib`, tested first.** Formulas and timing are plain TypeScript with
   injectable clocks, unit tested with Vitest. React components stay thin.
3. **Measure "smooth".** For the custom controls, smooth means: no dropped frames while
   dragging (check in DevTools Performance), at most one seek in flight, no audible click on
   speed changes, and the playhead never jumps backwards after a step.
4. **No secrets in the repo.** The Google client ID lives in `.env.local` (git-ignored);
   `.env.example` documents it.
5. **Small PRs with a clear description**, CI runs type check, lint and tests.

## Manual test checklist (Drive)

Things unit tests can't cover:

- [ ] Sign in, paste a folder link, queue fills in natural order.
- [ ] A large video (> 500 MB) starts within a couple of seconds (streaming, not downloading).
- [ ] Seek to 90% of a large video: playback resumes quickly (range request, check Network).
- [ ] Hold step forward for 3 s on a Drive video: playhead moves smoothly, Network shows
      seeks not piling up.
- [ ] Leave the tab for over an hour, come back, press play: token refreshes silently.
- [ ] Reload the page while a Drive file is selected: service worker takes control, plays.
- [ ] Audio file in the queue: artwork card shows, controls stay visible.
- [ ] Media keys / lock screen show the track and work.

## Log

| Date | What | Why / notes |
|---|---|---|
| 2026-12-10 | Retired the 2024 HTML stub (YouTube iframes) and started the React rebuild. | New goal: a Drive-backed audio/video queue with smooth custom controls, as a public React showcase. |
| 2026-12-10 | Wrote product, features, UX, accessibility and design docs. | Design before code. |
| 2026-12-10 | Chose a service worker for Drive streaming. | `<video>` can't send auth headers and Drive rejects tokens in URLs; downloading whole files breaks seeking and start time. |
| 2026-12-10 | Chose `drive.readonly` over `drive.file` + Picker. | Only `drive.readonly` can list a folder; fine in Testing mode. Picker kept as the public-launch path. |
| 2026-12-10 | Speed range 0.25x to 4x on a log scale. | Firefox mutes outside it; log scale centres 1x and makes equal distances equal ratios. |
| 2026-12-10 | Built the app: pure logic in `src/lib`, `PlayerController` as an external store, custom sliders and step buttons. 63 unit and component tests. | |
| 2026-12-10 | Drove the production build in Chrome with Playwright: local folder, steps (5 clicks = 25.2 s), hold-to-scrub, speed drag to 2.0x with glide, keys. | Checked "smooth" in a real browser, not just jsdom. |
| 2026-12-10 | Tested the Drive path with stubbed sign-in and routed `googleapis.com`: worker sent `Bearer` + `Range`, Drive-style 206 responses played, seeks made new range requests. | Proves the streaming design without real credentials. |
| 2026-12-10 | Fixed audio card overflowing the control bar on phones. | Found in the 390 px screenshot. |
