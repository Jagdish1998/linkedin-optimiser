import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeToggle } from '../../src/components/ui/ThemeToggle';
import { STORAGE_KEYS } from '../../src/lib/storage';
import { renderWithProviders } from '../helpers/render';

/** Pretends the OS is in dark mode, and hands back the registered listeners. */
function stubMatchMedia(prefersDark: boolean) {
  const listeners = new Set<() => void>();
  const stub = vi.fn((query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal('matchMedia', stub);
  return listeners;
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.style.colorScheme = '';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts on "system", so the OS choice is followed until told otherwise', () => {
    renderWithProviders(<ThemeToggle />);

    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toHaveAttribute(
      'title',
      'Theme: System'
    );
  });

  it('names the action, not the current state', async () => {
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  });

  it('cycles system → light → dark → system, so all three are reachable', async () => {
    const { user } = renderWithProviders(<ThemeToggle />);
    const press = () => user.click(screen.getByRole('button'));

    await press();
    expect(screen.getByRole('button')).toHaveAttribute('title', 'Theme: Light');
    await press();
    expect(screen.getByRole('button')).toHaveAttribute('title', 'Theme: Dark');
    await press();
    expect(screen.getByRole('button')).toHaveAttribute('title', 'Theme: System');
  });

  it('puts the dark class on <html>, which is what Tailwind switches on', async () => {
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button')); // light
    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('light');

    await user.click(screen.getByRole('button')); // dark
    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('persists the choice, so a reload does not lose it', async () => {
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button'));

    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('"light"');
  });

  it('restores a stored choice on mount', () => {
    localStorage.setItem(STORAGE_KEYS.theme, '"dark"');
    renderWithProviders(<ThemeToggle />);

    expect(screen.getByRole('button')).toHaveAttribute('title', 'Theme: Dark');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('ignores a stored value that is not a theme', () => {
    localStorage.setItem(STORAGE_KEYS.theme, '"chartreuse"');
    renderWithProviders(<ThemeToggle />);

    expect(screen.getByRole('button')).toHaveAttribute('title', 'Theme: System');
  });

  it('resolves "system" against the OS preference', () => {
    stubMatchMedia(true);
    renderWithProviders(<ThemeToggle />);

    expect(document.documentElement).toHaveClass('dark');
  });

  it('keeps following the OS while the choice is "system"', () => {
    const listeners = stubMatchMedia(false);
    renderWithProviders(<ThemeToggle />);
    expect(document.documentElement).not.toHaveClass('dark');

    // The user switched their OS to dark while the page was open.
    stubMatchMedia(true);
    act(() => {
      for (const listener of listeners) listener();
    });

    expect(document.documentElement).toHaveClass('dark');
  });

  it('stops following the OS once a choice is made', async () => {
    const listeners = stubMatchMedia(false);
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button')); // explicit light
    expect(listeners.size).toBe(0);
  });

  it('survives an environment with no matchMedia at all', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(() => renderWithProviders(<ThemeToggle />)).not.toThrow();
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
