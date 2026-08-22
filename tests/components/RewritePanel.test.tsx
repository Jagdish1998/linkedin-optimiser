import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { RewriteSet } from '../../src/core/types';
import { RewritePanel } from '../../src/features/analyzer/RewritePanel';
import { renderWithProviders } from '../helpers/render';

/**
 * The engine never invents a number: where it cannot read a fact off the profile
 * it emits a `[placeholder]`. Most of what this panel does is make those
 * impossible to paste onto a live profile by accident, so that is what is tested.
 */
function rewrites(overrides: Partial<RewriteSet> = {}): RewriteSet {
  return {
    headline: [
      {
        id: 'direct',
        label: 'Direct',
        description: 'Says what you do.',
        text: 'Data Analyst · SQL & Python',
      },
      {
        id: 'outcome',
        label: 'Outcome-led',
        description: 'Leads with a result.',
        text: 'Data Analyst · Cut reporting time by [metric]% at [company]',
      },
    ],
    about: [
      {
        id: 'story',
        label: 'Story',
        description: 'Opens with a hook.',
        text: 'I turn messy retail data into decisions.\n\nReach me at [email].',
      },
    ],
    ...overrides,
  };
}

const headlineTabs = () => screen.getByRole('tablist', { name: 'Headline rewrite style' });
const aboutTabs = () => screen.getByRole('tablist', { name: 'About rewrite style' });

describe('RewritePanel', () => {
  it('warns about the gaps before showing any text', () => {
    renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    expect(
      screen.getByText('Fill in every highlighted gap before you publish.')
    ).toBeInTheDocument();
    expect(screen.getByText(/never invent a number for you/)).toBeInTheDocument();
  });

  it('gives the headline and the About their own tab lists', () => {
    renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    expect(within(headlineTabs()).getAllByRole('tab')).toHaveLength(2);
    expect(within(aboutTabs()).getAllByRole('tab')).toHaveLength(1);
  });

  it('opens on the first variant', () => {
    renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    expect(within(headlineTabs()).getByRole('tab', { name: 'Direct' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('Data Analyst · SQL & Python')).toBeInTheDocument();
  });

  it('switches variant without touching the other field', async () => {
    const { user } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    await user.click(within(headlineTabs()).getByRole('tab', { name: 'Outcome-led' }));

    expect(screen.getByText('Leads with a result.')).toBeInTheDocument();
    expect(screen.queryByText('Data Analyst · SQL & Python')).not.toBeInTheDocument();
    // The About panel is unaffected.
    expect(screen.getByText('Opens with a hook.')).toBeInTheDocument();
  });

  it('highlights each placeholder as a mark, not as plain text', async () => {
    const { user, container } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);
    await user.click(within(headlineTabs()).getByRole('tab', { name: 'Outcome-led' }));

    const marks = Array.from(container.querySelectorAll('mark')).map((node) => node.textContent);
    expect(marks).toEqual(['[metric]', '[company]', '[email]']);
  });

  it('counts the placeholders that still need filling in', async () => {
    const { user } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    expect(screen.getByText('1 placeholder to fill in')).toBeInTheDocument(); // the About variant

    await user.click(within(headlineTabs()).getByRole('tab', { name: 'Outcome-led' }));
    expect(screen.getByText('2 placeholders to fill in')).toBeInTheDocument();
  });

  it('says nothing about placeholders on a variant with none', () => {
    renderWithProviders(
      <RewritePanel
        rewrites={rewrites({
          about: [{ id: 'plain', label: 'Plain', description: 'No gaps.', text: 'Finished copy.' }],
        })}
      />
    );

    expect(screen.queryByText(/placeholder/)).not.toBeInTheDocument();
  });

  it('shows the character count, because both fields have a cap', () => {
    renderWithProviders(<RewritePanel rewrites={rewrites()} />);
    expect(screen.getByText('27 characters')).toBeInTheDocument();
  });

  it('copies the variant text, and reminds the user about the gaps', async () => {
    const { user } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);
    await user.click(within(headlineTabs()).getByRole('tab', { name: 'Outcome-led' }));

    await user.click(
      within(screen.getByText('Leads with a result.').closest('div')!).getByRole('button', {
        name: 'Copy',
      })
    );

    expect(await navigator.clipboard.readText()).toBe(
      'Data Analyst · Cut reporting time by [metric]% at [company]'
    );
    expect(
      await screen.findByText('Copied — remember to replace 2 placeholders')
    ).toBeInTheDocument();
  });

  it('does not mention placeholders when the copied text has none', async () => {
    const { user } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    await user.click(screen.getAllByRole('button', { name: 'Copy' })[0]!);

    expect(await screen.findByText('Copied to your clipboard')).toBeInTheDocument();
  });

  it('keys the copied state per field, so two panels do not both light up', async () => {
    const { user } = renderWithProviders(<RewritePanel rewrites={rewrites()} />);

    await user.click(screen.getAllByRole('button', { name: 'Copy' })[0]!);

    expect(screen.getAllByRole('button', { name: 'Copied' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(1);
  });

  it('renders nothing for a field with no variants', () => {
    renderWithProviders(<RewritePanel rewrites={rewrites({ about: [] })} />);

    expect(headlineTabs()).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'About rewrite style' })).not.toBeInTheDocument();
  });
});
