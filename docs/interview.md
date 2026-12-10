# Interview questions

Questions an interviewer could ask about Keys Music, with model answers based on this code.

### 1. Why is the speed slider logarithmic, and what's the formula?

Playback speed is perceived as a ratio: going from 1x to 2x feels like the same size of change
as 0.5x to 1x. A linear slider from 0.25x to 4x would put 1x at 20% of the width and squash
the slow half. I map slider position `t` in [0, 1] to `rate = 0.25 * 16^t`, and back with
`t = ln(rate / 0.25) / ln(16)`. 1x is at exactly 0.5, 0.5x at 0.25, 2x at 0.75. On top of
that there are soft detents at common speeds (snap within 1.5% of the track, Alt to disable),
and keyboard steps of 1/32 of the track, about 9% per press.

### 2. Changing `playbackRate` abruptly can click. How did you smooth it?

The slider sets a *target*. A `SpeedRamp` moves the applied rate toward it every animation
frame with exponential smoothing in log space:
`log r += (log target - log r) * (1 - e^(-dt/τ))`, τ = 80 ms. The `1 - e^(-dt/τ)` term
makes it frame-rate independent; working in log space makes equal ratios take equal time.
It writes to the element only when the rate moves by more than 0.5%, and stops scheduling
frames once it's within 0.1% of the target, so it costs nothing at rest.

### 3. What goes wrong if a step button just does `video.currentTime += 5` on every press?

Two things. Each assignment starts an asynchronous seek; on a streamed file several in a row
cancel each other's range requests and the picture stutters. And `currentTime` may still
report the old position while a seek is pending, so five quick clicks don't add up to 25
seconds. My `SeekScheduler` keeps a single target, allows one seek in flight, and on
`seeked` jumps straight to the latest target. Steps are relative to the target, and the
timeline shows the target while pending, so the UI responds instantly.

### 4. How does the `<video>` element play a private Google Drive file?

Drive's media endpoint needs an `Authorization: Bearer` header, which media elements can't
send, and Drive stopped accepting tokens in the query string. Downloading the file with
`fetch` into a blob works but kills streaming. So a service worker intercepts requests to
`./drive-stream/<id>`, gets a token from the page over a `MessageChannel`, and forwards the
request to Drive with the auth header and the browser's original `Range` header. Drive
answers `206 Partial Content`, which the worker passes straight through, so the browser's
own buffering and seeking work as normal.

### 5. What are the trade-offs of the `drive.readonly` scope?

It's the only scope that can list a folder's contents, which is what "link a folder" needs.
But it's a *restricted* scope: before the app can be used by the public, Google requires
verification and a security assessment. In Testing mode, up to 100 named test users work
without review, which suits a personal tool and a portfolio demo. The alternative is
`drive.file` with the Google Picker: no review, but the user must pick files in Google's
dialog, and the app only sees those files.

### 6. Why `useSyncExternalStore` instead of `useState` + `useEffect`?

The media element is the real source of truth. I wrapped it in a `PlayerController` class
that listens to media events and publishes immutable snapshots. React subscribes with
`useSyncExternalStore`, which is built for external mutable sources and avoids tearing in
concurrent rendering. It also keeps the logic testable without React.

### 7. How do you keep the timeline smooth without re-rendering at 60 fps?

`timeupdate` only fires about four times a second, so a playhead bound to it jumps. The
`Timeline` runs its own `requestAnimationFrame` loop that reads `player.getTime()` and sets
`transform` on the fill and thumb directly through refs. Transforms are compositor-only, so
there's no layout or paint. React state changes only every 5 seconds, for the slider's
`aria-valuenow`.

### 8. How does hold-to-scrub work, and how did you test it?

`useHoldRepeat` fires once on `pointerdown`, then after 350 ms repeats every 90 ms. The
multiplier doubles for each second of repeating (x1, x2, x4, x8). Pointer capture means
`pointerup` arrives even if the pointer drifts off the button. The timing formula is a pure
function with a table test, and the component test uses Vitest fake timers to check the
delay, the repeat and that releasing stops it.

### 9. How did you test a service worker and Google sign-in without real credentials?

Unit tests cover everything pure (scale maths, ramp with a fake clock, seek scheduler with a
fake media element, queue reducer, Drive API with a mocked `fetch`). For the Drive path end to
end, I ran the production build in Chrome with Playwright, stubbed `window.google` so sign-in
returns a fake token, and routed `googleapis.com` to a handler that checks the Bearer header
and serves a real WebM file with `Range` support. That proved the worker adds the header,
forwards ranges, and that seeking issues new range requests.

### 10. One `<video>` element for both audio and video: why?

The controller, listeners, seek scheduler and ramp all bind to one element. Swapping between
`<audio>` and `<video>` would remount it and lose those bindings mid-queue. A `<video>`
element plays audio files fine; for audio I hide it and show an artwork card on top.

### 11. What would you do next?

Google Picker as a no-review Drive path, resume position per file, A-B looping for practice,
and a waveform or thumbnail preview on the timeline. For quality: Playwright tests in CI with
generated media, and a performance budget check on slider drag (no long tasks while dragging).
