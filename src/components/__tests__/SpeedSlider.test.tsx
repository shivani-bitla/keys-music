import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SpeedSlider } from '../SpeedSlider';

describe('SpeedSlider', () => {
  it('exposes the speed, not the slider position, to assistive tech', () => {
    render(<SpeedSlider rate={1.25} onChange={() => {}} />);
    const slider = screen.getByRole('slider', { name: 'Playback speed' });
    expect(slider).toHaveAttribute('aria-valuenow', '1.25');
    expect(slider).toHaveAttribute('aria-valuemin', '0.25');
    expect(slider).toHaveAttribute('aria-valuemax', '4');
    expect(slider).toHaveAttribute('aria-valuetext', '1.25 times');
    expect(screen.getByText('1.25x')).toBeInTheDocument();
  });

  it('steps logarithmically with the keyboard', () => {
    const onChange = vi.fn();
    render(<SpeedSlider rate={1} onChange={onChange} />);
    const slider = screen.getByRole('slider');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(1.09);
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(0.92);
    fireEvent.keyDown(slider, { key: 'ArrowRight', shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith(1.02);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(4);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(0.25);
  });

  it('resets to 1x on double-click', () => {
    const onChange = vi.fn();
    render(<SpeedSlider rate={2.3} onChange={onChange} />);
    fireEvent.doubleClick(screen.getByRole('slider'));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('puts 1x in the middle of the track', () => {
    const { container } = render(<SpeedSlider rate={1} onChange={() => {}} />);
    const rail = container.querySelector<HTMLElement>('.slider-rail')!;
    expect(rail.style.transform).toBe('translateX(50%)');
  });
});
