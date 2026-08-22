import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { KeywordAnalysis } from '../../src/core/types';
import { KeywordPanel } from '../../src/features/analyzer/KeywordPanel';
import { renderWithProviders } from '../helpers/render';

function keywords(overrides: Partial<KeywordAnalysis> = {}): KeywordAnalysis {
  return {
    roleId: 'data-analytics',
    roleLabel: 'Data / Analytics',
    coverage: 0.4,
    present: ['sql', 'dashboard'],
    missing: ['etl', 'python', 'excel'],
    ...overrides,
  };
}

describe('KeywordPanel', () => {
  it('renders nothing when no target role was picked', () => {
    renderWithProviders(
      <KeywordPanel
        keywords={keywords({
          roleId: null,
          roleLabel: null,
          coverage: 0,
          present: [],
          missing: [],
        })}
      />
    );

    // An empty panel would imply the user is missing every term, when in fact
    // they were never asked the question.
    expect(screen.queryByText('Keyword coverage')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('names the role the terms come from', () => {
    renderWithProviders(<KeywordPanel keywords={keywords()} />);

    expect(screen.getByText('Keyword coverage')).toBeInTheDocument();
    expect(
      screen.getByText('Against the terms recruiters search for Data / Analytics roles.')
    ).toBeInTheDocument();
  });

  it('shows coverage as a percentage of the terms for that role', () => {
    renderWithProviders(<KeywordPanel keywords={keywords()} />);
    expect(screen.getByText('40% of 5')).toBeInTheDocument();
  });

  it('lists the missing terms with a count', () => {
    renderWithProviders(<KeywordPanel keywords={keywords()} />);

    expect(screen.getByText('Missing (3)')).toBeInTheDocument();
    expect(screen.getByText('etl')).toBeInTheDocument();
    expect(screen.getByText('python')).toBeInTheDocument();
  });

  it('lists what is already there, so the panel is not only bad news', () => {
    renderWithProviders(<KeywordPanel keywords={keywords()} />);

    expect(screen.getByText('Already there (2)')).toBeInTheDocument();
    expect(screen.getByText('sql')).toBeInTheDocument();
  });

  it('tells a user below target what to aim for', () => {
    renderWithProviders(<KeywordPanel keywords={keywords({ coverage: 0.2 })} />);

    expect(screen.getByText(/Aim for at least 30%/)).toBeInTheDocument();
    expect(screen.queryByText(/Above the 30%/)).not.toBeInTheDocument();
  });

  it('acknowledges a user who is above target', () => {
    renderWithProviders(<KeywordPanel keywords={keywords({ coverage: 0.6 })} />);
    expect(screen.getByText(/Above the 30% we look for/)).toBeInTheDocument();
  });

  it('treats exactly the target as meeting it', () => {
    const { container } = renderWithProviders(
      <KeywordPanel keywords={keywords({ coverage: 0.3 })} />
    );

    expect(screen.getByText(/Above the 30% we look for/)).toBeInTheDocument();
    expect(container.querySelector('.bg-success-500')).not.toBeNull();
  });

  it('fills the bar to the coverage figure', () => {
    const { container } = renderWithProviders(
      <KeywordPanel keywords={keywords({ coverage: 0.4 })} />
    );
    expect(container.querySelector<HTMLElement>('.rounded-pill > div')).toHaveStyle({
      width: '40%',
    });
  });

  it('drops the missing list once nothing is missing', () => {
    renderWithProviders(
      <KeywordPanel keywords={keywords({ coverage: 1, present: ['sql', 'python'], missing: [] })} />
    );

    expect(screen.queryByText(/^Missing/)).not.toBeInTheDocument();
    expect(screen.getByText('Already there (2)')).toBeInTheDocument();
  });

  it('drops the "already there" list when none of the terms are used yet', () => {
    renderWithProviders(
      <KeywordPanel keywords={keywords({ coverage: 0, present: [], missing: ['sql'] })} />
    );

    expect(screen.queryByText(/^Already there/)).not.toBeInTheDocument();
    expect(screen.getByText('Missing (1)')).toBeInTheDocument();
  });

  it('warns against keyword stuffing on the way out', () => {
    renderWithProviders(<KeywordPanel keywords={keywords()} />);
    expect(screen.getByText(/Keyword stuffing does not work/)).toBeInTheDocument();
  });
});
