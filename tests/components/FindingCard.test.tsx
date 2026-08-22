import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FindingCard } from '../../src/features/analyzer/FindingCard';
import { finding } from '../fixtures/findings';
import { renderWithProviders } from '../helpers/render';

/**
 * `userEvent.setup()` installs its own clipboard stub over `navigator.clipboard`,
 * so these read the text back through that stub rather than spying on the shim in
 * `tests/setup.ts` — the shim is never reached once a user session exists.
 */
describe('FindingCard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the title, severity and rule id without being opened', () => {
    renderWithProviders(<FindingCard finding={finding()} />);

    expect(screen.getByText('Your headline is too short to say anything')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('headline.too-short')).toBeInTheDocument();
  });

  it('starts collapsed, with the detail hidden rather than unmounted', () => {
    renderWithProviders(<FindingCard finding={finding()} />);

    const toggle = screen.getByRole('button', { expanded: false });
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!);

    // Kept in the DOM so browser find-in-page reaches a collapsed finding.
    expect(panel).not.toBeNull();
    expect(panel).not.toBeVisible();
    expect(panel).toHaveTextContent('Why it matters');
  });

  it('opens on click and reflects that in aria-expanded', async () => {
    const { user } = renderWithProviders(<FindingCard finding={finding()} />);
    const toggle = screen.getByRole('button', { expanded: false });

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/The headline follows you into every search result/)).toBeVisible();
    expect(screen.getByText(/Add what you do and who for/)).toBeVisible();
  });

  it('closes again on a second click', async () => {
    const { user } = renderWithProviders(<FindingCard finding={finding()} defaultOpen />);
    const toggle = screen.getByRole('button', { expanded: true });

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('can start open, for the "start here" list', () => {
    renderWithProviders(<FindingCard finding={finding()} defaultOpen />);
    expect(screen.getByRole('button', { expanded: true })).toBeInTheDocument();
  });

  it('lists the matched text as evidence when the rule supplied any', () => {
    renderWithProviders(
      <FindingCard
        finding={finding({ evidence: ['Responsible for', 'various tasks'] })}
        defaultOpen
      />
    );

    expect(screen.getByText('Found in your profile')).toBeInTheDocument();
    expect(screen.getByText('Responsible for')).toBeInTheDocument();
    expect(screen.getByText('various tasks')).toBeInTheDocument();
  });

  it('omits the evidence block entirely when there is none', () => {
    renderWithProviders(<FindingCard finding={finding({ evidence: [] })} defaultOpen />);
    expect(screen.queryByText('Found in your profile')).not.toBeInTheDocument();
  });

  it('copies the whole finding — title, why and fix — not just the title', async () => {
    const target = finding();
    const { user } = renderWithProviders(<FindingCard finding={target} />);

    await user.click(screen.getByRole('button', { name: `Copy the fix for ${target.title}` }));

    expect(await navigator.clipboard.readText()).toBe(
      `${target.title}\n\nWhy it matters: ${target.why}\n\nFix: ${target.fix}`
    );
  });

  it('confirms the copy in a toast and on the button itself', async () => {
    const { user } = renderWithProviders(<FindingCard finding={finding()} />);

    await user.click(screen.getByRole('button', { name: /^Copy the fix for/ }));

    expect(await screen.findByText('Fix copied to your clipboard')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('does not claim success when the clipboard is unavailable', async () => {
    const { user } = renderWithProviders(<FindingCard finding={finding()} />);
    // Denied permission, non-secure origin, or an in-app browser. jsdom has no
    // `document.execCommand`, so the fallback fails too — as it would there.
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));

    await user.click(screen.getByRole('button', { name: /^Copy the fix for/ }));

    expect(
      await screen.findByText('Could not copy — select the text and copy it manually')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copied' })).not.toBeInTheDocument();
  });

  it('gives each finding its own panel id, so two cards do not collide', () => {
    const { container } = renderWithProviders(
      <>
        <FindingCard finding={finding({ id: 'headline.too-short' })} />
        <FindingCard
          finding={finding({ id: 'about.missing', title: 'You have no About section' })}
        />
      </>
    );

    const ids = Array.from(container.querySelectorAll('[aria-controls]')).map((node) =>
      node.getAttribute('aria-controls')
    );
    expect(ids).toEqual(['finding-panel-headline.too-short', 'finding-panel-about.missing']);
  });

  it('colours the left border by severity', () => {
    const { container } = renderWithProviders(
      <FindingCard finding={finding({ severity: 'polish' })} />
    );
    expect(container.firstElementChild).toHaveClass('border-l-polish-500');
  });
});
