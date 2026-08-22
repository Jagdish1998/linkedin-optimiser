import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useToast } from '../../src/components/ui/toastContext';
import { renderWithProviders } from '../helpers/render';

/**
 * These use `fireEvent` rather than `userEvent`, which is the one place in the
 * suite that is worth the exception: toasts auto-dismiss on a 3500 ms timer, so
 * the test needs fake timers, and `userEvent` awaits real ones between every
 * pointer event. `fireEvent` is synchronous, so the two coexist.
 */
function Harness() {
  const toast = useToast();
  return (
    <div>
      <button onClick={() => toast.success('It worked')}>Success</button>
      <button onClick={() => toast.error('It failed')}>Error</button>
    </div>
  );
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a success toast when asked', () => {
    renderWithProviders(<Harness />);
    click('Success');

    expect(screen.getByText('It worked')).toBeInTheDocument();
  });

  it('shows an error toast when asked', () => {
    renderWithProviders(<Harness />);
    click('Error');

    expect(screen.getByText('It failed')).toBeInTheDocument();
  });

  it('stacks multiple toasts rather than replacing the first', () => {
    renderWithProviders(<Harness />);
    click('Success');
    click('Error');

    expect(screen.getByText('It worked')).toBeInTheDocument();
    expect(screen.getByText('It failed')).toBeInTheDocument();
  });

  it('auto-dismisses after 3500 milliseconds', () => {
    renderWithProviders(<Harness />);
    click('Success');

    act(() => {
      vi.advanceTimersByTime(3499);
    });
    expect(screen.getByText('It worked')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('It worked')).not.toBeInTheDocument();
  });

  it('dismisses each toast on its own timer, oldest first', () => {
    renderWithProviders(<Harness />);
    click('Success');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    click('Error');

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(screen.queryByText('It worked')).not.toBeInTheDocument();
    expect(screen.getByText('It failed')).toBeInTheDocument();
  });

  it('dismisses on button press, without waiting for the timer', () => {
    renderWithProviders(<Harness />);
    click('Success');

    click('Dismiss');

    expect(screen.queryByText('It worked')).not.toBeInTheDocument();
  });

  it('announces the message to a screen reader without stealing focus', () => {
    const { container } = renderWithProviders(<Harness />);
    const live = container.querySelector('[aria-live]');

    // `polite`, not `assertive`: nothing here is worth interrupting a reader for.
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveAttribute('aria-atomic', 'false');
  });

  it('keeps the toast layer out of print output', () => {
    const { container } = renderWithProviders(<Harness />);
    expect(container.querySelector('[aria-live]')).toHaveClass('no-print');
  });
});
