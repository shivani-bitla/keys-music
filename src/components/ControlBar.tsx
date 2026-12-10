import type { PlayerController, PlayerSnapshot } from '../player/PlayerController';
import { STEP_SIZES, isStepSize } from '../lib/stepper';
import type { StepSize } from '../lib/stepper';
import { SpeedSlider } from './SpeedSlider';
import { StepButton } from './StepButton';
import { Timeline } from './Timeline';
import { FullscreenIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, VolumeIcon } from './Icons';

interface Props {
  player: PlayerController;
  state: PlayerSnapshot;
  stepSize: StepSize;
  onStepSize: (size: StepSize) => void;
  onPrev: () => void;
  onNext: () => void;
  canPlay: boolean;
  isVideo: boolean;
  onFullscreen: () => void;
}

export function ControlBar({ player, state, stepSize, onStepSize, onPrev, onNext, canPlay, isVideo, onFullscreen }: Props) {
  return (
    <div className="control-bar">
      <Timeline player={player} duration={state.duration} stepSize={stepSize} />
      <div className="control-row">
        <div className="control-group transport">
          <button type="button" className="icon-button" aria-label="Previous" title="Previous (P)" onClick={onPrev} disabled={!canPlay}>
            <PrevIcon />
          </button>
          <StepButton direction={-1} stepSize={stepSize} onStep={(s) => player.step(s)} disabled={!canPlay} />
          <button
            type="button"
            className="icon-button play-button"
            aria-label={state.paused ? 'Play' : 'Pause'}
            title={state.paused ? 'Play (Space)' : 'Pause (Space)'}
            onClick={() => player.toggle()}
            disabled={!canPlay}
          >
            {state.paused ? <PlayIcon /> : <PauseIcon />}
          </button>
          <StepButton direction={1} stepSize={stepSize} onStep={(s) => player.step(s)} disabled={!canPlay} />
          <button type="button" className="icon-button" aria-label="Next" title="Next (N)" onClick={onNext} disabled={!canPlay}>
            <NextIcon />
          </button>
          <label className="step-select">
            <span className="visually-hidden">Step size</span>
            <select
              value={stepSize}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (isStepSize(v)) onStepSize(v);
              }}
              title="Step size"
            >
              {STEP_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}s step
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="control-group">
          <span className="control-label" aria-hidden="true">
            Speed
          </span>
          <SpeedSlider rate={state.rate} onChange={(r) => player.setRate(r)} />
        </div>

        <div className="control-group volume">
          <button
            type="button"
            className="icon-button"
            aria-label={state.muted ? 'Unmute' : 'Mute'}
            title="Mute (M)"
            onClick={() => player.toggleMute()}
          >
            <VolumeIcon muted={state.muted || state.volume === 0} />
          </button>
          <input
            type="range"
            className="volume-slider"
            min={0}
            max={1}
            step={0.01}
            value={state.muted ? 0 : state.volume}
            aria-label="Volume"
            onChange={(e) => player.setVolume(Number(e.target.value))}
          />
          {isVideo && (
            <button type="button" className="icon-button" aria-label="Fullscreen" title="Fullscreen (F)" onClick={onFullscreen}>
              <FullscreenIcon />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
