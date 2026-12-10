import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StepButton } from '../StepButton';
import { HOLD_DELAY, REPEAT_INTERVAL } from '../../lib/stepper';

describe('StepButton', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is labelled with its size and steps once on a tap', () => {
    const onStep = vi.fn();
    render(<StepButton direction={-1} stepSize={5} onStep={onStep} />);
    const button = screen.getByRole('button', { name: 'Back 5 seconds' });
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(button, { pointerId: 1 });
    vi.advanceTimersByTime(2000);
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenCalledWith(-5);
  });

  it('repeats and accelerates while held', () => {
    const onStep = vi.fn();
    render(<StepButton direction={1} stepSize={5} onStep={onStep} />);
    const button = screen.getByRole('button', { name: 'Forward 5 seconds' });
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    vi.advanceTimersByTime(HOLD_DELAY + REPEAT_INTERVAL);
    expect(onStep).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1100);
    expect(onStep).toHaveBeenLastCalledWith(10); // x2 after a second of repeating
    fireEvent.pointerUp(button, { pointerId: 1 });
    const calls = onStep.mock.calls.length;
    vi.advanceTimersByTime(1000);
    expect(onStep).toHaveBeenCalledTimes(calls);
  });

  it('steps from the keyboard', () => {
    const onStep = vi.fn();
    render(<StepButton direction={1} stepSize={10} onStep={onStep} />);
    const button = screen.getByRole('button', { name: 'Forward 10 seconds' });
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.keyUp(button, { key: 'Enter' });
    expect(onStep).toHaveBeenCalledWith(10);
  });
});
