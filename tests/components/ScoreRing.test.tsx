import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GRADE_BLURBS } from '../../src/core/scoring';
import { ScoreRing } from '../../src/features/analyzer/ScoreRing';
import { renderWithProviders } from '../helpers/render';

/** The visible ring is `aria-hidden`, so read the sweep off the stroke offset. */
const sweptFraction = (container: HTMLElement) => {
  const arc = container.querySelectorAll('circle')[1]!;
  const circumference = Number(arc.getAttribute('stroke-dasharray'));
  const offset = Number(arc.getAttribute('stroke-dashoffset'));
  return 1 - offset / circumference;
};

describe('ScoreRing', () => {
  it('shows the score and the grade', () => {
    renderWithProviders(<ScoreRing score={72} grade="B" />);

    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText('out of 100')).toBeInTheDocument();
    expect(screen.getByText('Grade B · 72/100')).toBeInTheDocument();
  });

  it('explains what the grade means, in the engine’s words', () => {
    renderWithProviders(<ScoreRing score={41} grade="D" />);
    expect(screen.getByText(GRADE_BLURBS.D)).toBeInTheDocument();
  });

  it('hides the SVG from screen readers and announces the text instead', () => {
    const { container } = renderWithProviders(<ScoreRing score={72} grade="B" />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    // Live, so the new score is read out as the user edits rather than requiring
    // them to go looking for it.
    expect(container.querySelector('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  });

  it('sweeps the arc in proportion to the score', () => {
    const { container } = renderWithProviders(<ScoreRing score={50} grade="C" />);
    expect(sweptFraction(container)).toBeCloseTo(0.5, 5);
  });

  it('draws nothing at zero and a full circle at 100', () => {
    const { container, unmount } = renderWithProviders(<ScoreRing score={0} grade="F" />);
    expect(sweptFraction(container)).toBeCloseTo(0, 5);
    unmount();

    const full = renderWithProviders(<ScoreRing score={100} grade="A" />);
    expect(sweptFraction(full.container)).toBeCloseTo(1, 5);
  });

  it('clamps a score outside 0..100 rather than overdrawing the ring', () => {
    const { container, unmount } = renderWithProviders(<ScoreRing score={140} grade="A" />);
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(sweptFraction(container)).toBeCloseTo(1, 5);
    unmount();

    const low = renderWithProviders(<ScoreRing score={-20} grade="F" />);
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(sweptFraction(low.container)).toBeCloseTo(0, 5);
  });

  it('colours the arc by band, so a bad score does not read as a good one', () => {
    const arcStroke = (score: number) => {
      const { container, unmount } = renderWithProviders(<ScoreRing score={score} grade="C" />);
      const stroke = container.querySelectorAll('circle')[1]!.getAttribute('stroke');
      unmount();
      return stroke;
    };

    expect(arcStroke(95)).toBe('var(--color-success-500)');
    expect(arcStroke(80)).toBe('var(--color-accent-500)');
    expect(arcStroke(65)).toBe('var(--color-brand-500)');
    expect(arcStroke(50)).toBe('var(--color-important-500)');
    expect(arcStroke(20)).toBe('var(--color-critical-500)');
  });

  it('animates the sweep, which the reduced-motion rule can switch off', () => {
    const { container } = renderWithProviders(<ScoreRing score={72} grade="B" />);
    expect(container.querySelectorAll('circle')[1]).toHaveStyle({
      transition: 'stroke-dashoffset 0.7s var(--ease-out-quint), stroke 0.4s linear',
    });
  });
});
