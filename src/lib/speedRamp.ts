/**
 * Glides an applied playback rate toward a target rate in log space, so that a
 * jump from 1x to 2x sounds like a quick slide instead of a click.
 *
 *   log r += (log target - log r) * (1 - e^(-dt / tau))
 *
 * The 1 - e^(-dt/tau) factor makes it frame-rate independent.
 */
export interface Scheduler {
  request(cb: (now: number) => void): number;
  cancel(id: number): void;
  now(): number;
}

export const browserScheduler: Scheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
};

export interface SpeedRampOptions {
  /** Time constant in ms. ~95% of a change is done after 3 * tau. */
  tau?: number;
  /** Only write to the element when the rate moved by more than this ratio. */
  writeThreshold?: number;
  /** Stop animating when within this ratio of the target. */
  settleThreshold?: number;
  scheduler?: Scheduler;
}

export class SpeedRamp {
  private applied: number;
  private target: number;
  private lastWritten: number;
  private frame: number | null = null;
  private lastTime = 0;
  private readonly tau: number;
  private readonly writeThreshold: number;
  private readonly settleThreshold: number;
  private readonly scheduler: Scheduler;

  constructor(
    private readonly write: (rate: number) => void,
    initialRate = 1,
    options: SpeedRampOptions = {},
  ) {
    this.applied = initialRate;
    this.target = initialRate;
    this.lastWritten = initialRate;
    this.tau = options.tau ?? 80;
    this.writeThreshold = options.writeThreshold ?? 0.005;
    this.settleThreshold = options.settleThreshold ?? 0.001;
    this.scheduler = options.scheduler ?? browserScheduler;
  }

  get current(): number {
    return this.applied;
  }

  get isRunning(): boolean {
    return this.frame !== null;
  }

  setTarget(rate: number): void {
    this.target = rate;
    if (this.frame === null) {
      this.lastTime = this.scheduler.now();
      this.frame = this.scheduler.request(this.tick);
    }
  }

  /** Jump straight to a rate, e.g. when a new track loads. */
  jumpTo(rate: number): void {
    this.stop();
    this.applied = this.target = rate;
    this.commit(rate);
  }

  stop(): void {
    if (this.frame !== null) this.scheduler.cancel(this.frame);
    this.frame = null;
  }

  private commit(rate: number): void {
    this.lastWritten = rate;
    this.write(rate);
  }

  private tick = (now: number): void => {
    const dt = Math.max(0, now - this.lastTime);
    this.lastTime = now;
    const logApplied = Math.log(this.applied);
    const logTarget = Math.log(this.target);
    const alpha = 1 - Math.exp(-dt / this.tau);
    this.applied = Math.exp(logApplied + (logTarget - logApplied) * alpha);

    if (Math.abs(Math.log(this.target / this.applied)) < this.settleThreshold) {
      this.applied = this.target;
      this.frame = null;
      if (this.lastWritten !== this.target) this.commit(this.target);
      return;
    }
    if (Math.abs(Math.log(this.applied / this.lastWritten)) > this.writeThreshold) {
      this.commit(this.applied);
    }
    this.frame = this.scheduler.request(this.tick);
  };
}
