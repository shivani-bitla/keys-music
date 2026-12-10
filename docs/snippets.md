# Snippets

Code worth remembering from Keys Music, and why it's written that way.

## 1. Log-scale slider in two lines

```ts
// src/lib/speedScale.ts
export function positionToRate(t: number): number {
  return MIN_RATE * Math.exp(clamp(t, 0, 1) * LOG_SPAN); // LOG_SPAN = ln(4 / 0.25)
}
export function rateToPosition(rate: number): number {
  return clamp(Math.log(rate / MIN_RATE) / LOG_SPAN, 0, 1);
}
```

**Why:** with 0.25x to 4x, a linear slider puts 1x at 20% of the width. On a log scale
`rate = 0.25 * 16^t`, so 1x is at exactly 0.5, and halving or doubling is always a quarter of
the track. Keep the inverse next to the forward function and test that they round-trip.

## 2. Frame-rate independent smoothing

```ts
// src/lib/speedRamp.ts
const alpha = 1 - Math.exp(-dt / this.tau);
this.applied = Math.exp(logApplied + (logTarget - logApplied) * alpha);
```

**Why:** the common `value += (target - value) * 0.1` per frame runs twice as fast on a
120 Hz screen. Using `1 - e^(-dt/τ)` makes the glide depend on elapsed time only. Doing it on
`log(rate)` makes 1x→2x and 2x→4x take the same time, which matches the log slider.

## 3. Only one seek in flight

```ts
// src/lib/seekScheduler.ts
request(time: number): void {
  this.target = clamp(time);
  if (this.issued === null) this.issue();   // idle: seek now
}                                           // busy: onSeeked picks up the latest target
private onSeeked = () => {
  if (this.target !== this.issued) return this.issue();
  this.target = this.issued = null;
};
```

**Why:** a held step button fires every 90 ms, faster than a streamed seek completes.
Setting `currentTime` on every press makes the browser cancel and restart range requests
and the picture stutters. Keeping only the latest target turns ten requests into two.
`step()` adds to `target`, not to `currentTime`, so five fast clicks are exactly 25 seconds.

## 4. Auth header for `<video>` via a service worker

```js
// public/sw.js
const headers = new Headers({ Authorization: `Bearer ${token}` });
const range = event.request.headers.get('Range');
if (range) headers.set('Range', range);
return fetch(`${DRIVE_MEDIA}${fileId}?alt=media`, { headers });
```

**Why:** media elements can't set headers, and Drive no longer accepts `?access_token=`.
Downloading the whole file into a blob breaks streaming. The worker forwards the browser's
own `Range` header, so Drive returns `206` and native buffering and seeking keep working.
The worker asks the page for the token over a `MessageChannel` every time, because the
browser can stop a worker and wipe its memory whenever it likes.

## 5. External store + `useSyncExternalStore`

```ts
// src/App.tsx
const [player] = useState(() => new PlayerController(prefs));
const state = useSyncExternalStore(player.subscribe, player.getSnapshot);
```

**Why:** the media element is the source of truth for playback; copying it into React
state with `useEffect` invites tearing and stale values. A plain class owns the element and
publishes immutable snapshots; React subscribes. The class is testable without React.

## 6. Draw the playhead outside React

```ts
// src/components/Timeline.tsx
const draw = () => {
  frame = requestAnimationFrame(draw);
  const p = player.getTime() / duration;
  playedRef.current!.style.transform = `scaleX(${p})`;
  railRef.current!.style.transform = `translateX(${p * 100}%)`;
};
```

**Why:** `timeupdate` is ~4 Hz, so a playhead bound to it jumps. An rAF loop reading
`currentTime` is smooth, and writing `transform` skips layout and paint. The thumb sits on a
full-width "rail" that is translated by a percentage of its own width, so no width
measurement is needed.

## 7. Pointer capture + rAF coalescing for sliders

```ts
onPointerDown: e.currentTarget.setPointerCapture(e.pointerId);
const schedule = (x: number) => {
  pending.current = x;
  frame.current ??= requestAnimationFrame(flush); // at most one update per frame
};
```

**Why:** pointer capture keeps the drag alive when the pointer leaves the track (and on
touch, with `touch-action: none`, stops the page scrolling). High-rate mice send 500+ events
a second; coalescing to animation frames keeps the work to one update per frame.

## 8. Hold to repeat, with acceleration

```ts
// src/lib/stepper.ts
export function holdMultiplier(repeatingForMs: number): number {
  return Math.min(MAX_MULTIPLIER, 2 ** Math.floor(repeatingForMs / 1000));
}
```

**Why:** a fixed repeat rate is either too slow for an hour-long lecture or too fast for a
short clip. Doubling every second held gives precise control first and range later. Keeping
the formula pure means the test is one table.
