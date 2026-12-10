import { useHoldRepeat } from '../hooks/useHoldRepeat';
import { StepBackIcon, StepForwardIcon } from './Icons';

interface Props {
  direction: 1 | -1;
  stepSize: number;
  onStep: (seconds: number) => void;
  disabled?: boolean;
}

/** Click to step, hold to scrub with acceleration. */
export function StepButton({ direction, stepSize, onStep, disabled }: Props) {
  const hold = useHoldRepeat((multiplier) => onStep(direction * stepSize * multiplier));
  const label = `${direction < 0 ? 'Back' : 'Forward'} ${stepSize} ${stepSize === 1 ? 'second' : 'seconds'}`;
  const Icon = direction < 0 ? StepBackIcon : StepForwardIcon;
  return (
    <button type="button" className="icon-button step-button" aria-label={label} title={`${label} (hold to scrub)`} disabled={disabled} {...hold}>
      <Icon />
      <span className="step-size" aria-hidden="true">
        {stepSize}
      </span>
    </button>
  );
}
