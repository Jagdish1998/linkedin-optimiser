import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';

/**
 * Global test setup.
 *
 * Kept minimal on purpose. Everything under `src/core/` is pure and needs none
 * of this — these shims exist only for the component tests, which run against
 * jsdom and hit a handful of browser APIs jsdom does not implement.
 */

afterEach(() => {
  cleanup();
  localStorage.clear();
});

beforeAll(() => {
  // jsdom implements neither of these, and the score ring and theme toggle both
  // read them on mount.
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }

  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }

  // Clipboard is behind a permission prompt in a real browser and absent in
  // jsdom, so the copy-to-clipboard hook gets a stub it can assert against.
  if (!navigator.clipboard) {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(() => Promise.resolve()) },
    });
  }
});
