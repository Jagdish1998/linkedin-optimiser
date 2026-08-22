import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SectionBar } from '../../src/features/analyzer/SectionBar';
import { sectionReport } from '../fixtures/findings';
import { renderWithProviders } from '../helpers/render';

/** The bar's fill is inline-styled, so read it off the style attribute. */
const fill = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.rounded-pill > div')!;

describe('SectionBar', () => {
  it('shows the label, the score and how much it is worth', () => {
    renderWithProviders(<SectionBar section={sectionReport({ score: 62, weight: 0.25 })} />);

    expect(screen.getByText('Headline')).toBeInTheDocument();
    expect(screen.getByText('62')).toBeInTheDocument();
    expect(screen.getByText('25% of your overall score')).toBeInTheDocument();
  });

  it('fills the bar to the score', () => {
    const { container } = renderWithProviders(
      <SectionBar section={sectionReport({ score: 62 })} />
    );
    expect(fill(container)).toHaveStyle({ width: '62%' });
  });

  it('distinguishes "not scored" from a score of zero', () => {
    const { container } = renderWithProviders(
      <SectionBar section={sectionReport({ score: null })} />
    );

    // The engine returns null when every rule in a section was skipped. A user
    // with no experience entries has nothing to judge — that must not read as
    // a failing grade.
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Not scored — nothing here to judge yet')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(fill(container)).toHaveStyle({ width: '0%' });
  });

  it('scores zero as zero, with the weight still shown', () => {
    renderWithProviders(<SectionBar section={sectionReport({ score: 0, weight: 0.3 })} />);

    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('30% of your overall score')).toBeInTheDocument();
  });

  it('counts the fixes, singular and plural', () => {
    const { unmount } = renderWithProviders(
      <SectionBar section={sectionReport({ findings: [sectionReport().findings[0]!] })} />
    );
    expect(screen.getByText('1 fix')).toBeInTheDocument();
    unmount();

    const two = sectionReport().findings[0]!;
    renderWithProviders(
      <SectionBar section={sectionReport({ findings: [two, { ...two, id: 'x' }] })} />
    );
    expect(screen.getByText('2 fixes')).toBeInTheDocument();
  });

  it('says nothing about fixes when a section is clean', () => {
    renderWithProviders(<SectionBar section={sectionReport({ findings: [] })} />);
    expect(screen.queryByText(/fix/)).not.toBeInTheDocument();
  });

  it('is a button that reports which section was picked', async () => {
    const onSelect = vi.fn();
    const { user } = renderWithProviders(
      <SectionBar
        section={sectionReport({ section: 'skills', label: 'Skills' })}
        onSelect={onSelect}
      />
    );

    await user.click(screen.getByRole('button', { name: /Skills/ }));

    expect(onSelect).toHaveBeenCalledWith('skills');
  });

  it('names the jump destination for a screen reader', () => {
    renderWithProviders(<SectionBar section={sectionReport()} onSelect={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: /Jump to the Headline section of the form/ })
    ).toBeInTheDocument();
  });

  it('is not a button when there is nowhere to jump to', () => {
    renderWithProviders(<SectionBar section={sectionReport()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
