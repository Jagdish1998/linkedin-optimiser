import type { ReactElement, ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { analyze } from '../../src/core/analyze';
import type { AudienceMode, ProfileInput, Report } from '../../src/core/types';
import { ToastProvider } from '../../src/components/ui/Toast';
import { FIXED_NOW } from '../fixtures/profiles';

/**
 * Helpers for the component tests.
 *
 * Everything that copies text or reports a failure calls `useToast`, so a bare
 * `render` of those components throws. Wrapping in the real provider rather than
 * a mock means the toast itself is asserted on — the message a user sees is part
 * of the behaviour under test, not an implementation detail.
 */
function Providers({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}

export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return {
    // Set up before render, per Testing Library's guidance, so pointer events
    // are wired for the elements that exist by the time we click them.
    user: userEvent.setup(),
    ...render(ui, { wrapper: Providers, ...options }),
  };
}

/** A real report, from the real engine, with the clock pinned. */
export function reportFor(profile: ProfileInput, mode: AudienceMode = 'jobSeeker'): Report {
  return analyze(profile, mode, { now: FIXED_NOW });
}
