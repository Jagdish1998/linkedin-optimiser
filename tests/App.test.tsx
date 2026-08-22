import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';
import { encodeShareLink } from '../src/lib/shareLink';
import { STORAGE_KEYS } from '../src/lib/storage';
import { MID_JOB_SEEKER } from './fixtures/profiles';

/**
 * Whole-app tests.
 *
 * The components have their own suites, so nothing here re-checks a label or a
 * character counter. What is tested is the wiring only `App.tsx` owns: where
 * state comes from on first paint (share link → localStorage → empty), when it
 * gets written back, and what the two panels do to each other.
 *
 * `App` provides its own `ToastProvider`, so these use a bare `render` rather
 * than the `renderWithProviders` helper.
 */

/** Stubs the optional backend probe. Never a real request. */
function stubBackend(body: unknown, ok = true) {
  const fetchMock = vi.fn(() =>
    Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response)
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function setup() {
  return { user: userEvent.setup(), ...render(<App />) };
}

const headlineInput = () => screen.getByLabelText(/Your headline/) as HTMLInputElement;
const gradeLine = () => screen.getByText(/^Grade [A-F] · \d+\/100$/);
const importDialog = () => document.querySelector('dialog') as HTMLDialogElement;

/** Base64url, the same shape the backend redirects with. */
const encodeIdentity = (payload: unknown) =>
  btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('App', () => {
  beforeEach(() => {
    // The default: no backend, so no sign-in button anywhere.
    stubBackend({ oauthEnabled: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    // Fragments are load-bearing here — reset the URL so one test's share link
    // cannot leak into the next.
    window.history.replaceState(null, '', '/');
  });

  /* --------------------------------------------------------- first paint --- */

  it('opens on the pitch, not on a zero score', () => {
    setup();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /what your LinkedIn profile is actually saying/i,
      })
    ).toBeInTheDocument();
    // A score of 0/100 for an empty form is noise, so the panel says so instead.
    expect(screen.getByText('Your score appears here')).toBeInTheDocument();
    expect(screen.queryByText('out of 100')).not.toBeInTheDocument();
  });

  it('offers a skip link and the three page landmarks', () => {
    setup();

    expect(screen.getByRole('link', { name: 'Skip to the analyser' })).toHaveAttribute(
      'href',
      '#analyser'
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('swaps the pitch for the score as soon as there is something to judge', async () => {
    const { user } = setup();

    await user.type(headlineInput(), 'Data Analyst');

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByText('out of 100')).toBeInTheDocument();
    expect(screen.queryByText('Your score appears here')).not.toBeInTheDocument();
  });

  it('re-scores once the typing settles', async () => {
    const { user } = setup();

    await user.type(headlineInput(), 'Analyst');
    const before = gradeLine().textContent;

    await user.click(headlineInput());
    await user.paste(' | SQL & Power BI | Cut the weekly close from 3 days to 4 hours');

    // The score is held one beat behind the keystrokes so it does not jitter
    // mid-word; this is the beat.
    await waitFor(() => {
      expect(gradeLine().textContent).not.toBe(before);
    });
  });

  /* ---------------------------------------------------------- persistence --- */

  it('saves the draft to this browser and nowhere else', async () => {
    const { user } = setup();

    await user.type(headlineInput(), 'Data Analyst');

    await waitFor(
      () => {
        const stored = localStorage.getItem(STORAGE_KEYS.profile);
        expect(stored).not.toBeNull();
        expect((JSON.parse(stored!) as { headline: string }).headline).toBe('Data Analyst');
      },
      { timeout: 3000 }
    );
    // Autosave is a local write, not a request. The only fetch this app makes is
    // the backend probe.
    expect(vi.mocked(fetch).mock.calls.every(([url]) => String(url).endsWith('/api/config'))).toBe(
      true
    );
  });

  it('restores the saved draft on the next visit', () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(MID_JOB_SEEKER));
    localStorage.setItem(STORAGE_KEYS.mode, JSON.stringify('professional'));

    setup();

    expect(headlineInput()).toHaveValue(MID_JOB_SEEKER.headline);
    expect(screen.getByRole('radio', { name: /Building my reputation/ })).toBeChecked();
    // Straight to the score: there is already something to judge.
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('shrugs off a corrupt saved draft rather than failing to start', () => {
    localStorage.setItem(STORAGE_KEYS.profile, '{ not json');

    setup();

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(headlineInput()).toHaveValue('');
  });

  it('clears everything on request, and says so', async () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(MID_JOB_SEEKER));
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Clear my data' }));

    expect(headlineInput()).toHaveValue('');
    expect(localStorage.getItem(STORAGE_KEYS.profile)).toBeNull();
    expect(
      await screen.findByText('Cleared. Nothing of yours is left in this browser.')
    ).toBeInTheDocument();
    // Back to the pitch, because there is nothing left to score.
    expect(screen.getByText('Your score appears here')).toBeInTheDocument();
  });

  /* ---------------------------------------------------------- share links --- */

  it('loads a shared profile from the fragment, ahead of the saved draft', async () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify({ headline: 'My own draft' }));
    window.location.hash = new URL(
      encodeShareLink({ profile: MID_JOB_SEEKER, mode: 'professional' }, 'http://localhost/')
    ).hash;

    setup();

    expect(headlineInput()).toHaveValue(MID_JOB_SEEKER.headline);
    expect(
      await screen.findByText(
        'Loaded a shared profile. Editing it here changes nothing for whoever sent it.'
      )
    ).toBeInTheDocument();
  });

  it('takes the payload out of the address bar once it is loaded', async () => {
    window.location.hash = new URL(
      encodeShareLink({ profile: MID_JOB_SEEKER, mode: 'jobSeeker' }, 'http://localhost/')
    ).hash;

    setup();

    // Otherwise a refresh silently reverts every edit, and the whole profile
    // stays readable over the visitor's shoulder.
    await waitFor(() => {
      expect(window.location.hash).toBe('');
    });
  });

  /* ------------------------------------------------------ optional sign-in --- */

  it('hides the sign-in button when no backend answers', async () => {
    stubBackend({}, false);
    setup();

    // Waited on rather than asserted immediately: the probe resolves a tick later,
    // so an instant assertion would pass even if the button did appear.
    await waitFor(() => {
      expect(vi.mocked(fetch)).toHaveBeenCalled();
    });
    expect(screen.queryByRole('link', { name: /Sign in with LinkedIn/ })).not.toBeInTheDocument();
  });

  it('shows the sign-in button only when a backend reports working OAuth', async () => {
    stubBackend({ oauthEnabled: true });
    setup();

    const link = await screen.findByRole('link', { name: /Sign in with LinkedIn/ });
    expect(link).toHaveAttribute('href', '/api/auth/linkedin');
  });

  it('greets a returning signed-in visitor, and is honest about what that gave them', async () => {
    window.location.hash = `#linkedin=${encodeIdentity({ name: 'Asha Menon', email: 'asha@example.com' })}`;

    setup();

    expect(
      within(screen.getByRole('banner')).getByText('Signed in as Asha Menon')
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Signed in. LinkedIn only shares your name and email — your headline and About still need pasting in.'
      )
    ).toBeInTheDocument();
  });

  it('reports a failed sign-in without wiping anything', async () => {
    window.location.hash = '#auth_error=cancelled';

    setup();

    expect(await screen.findByText('Sign-in cancelled. Nothing changed.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  /* ---------------------------------------------------------------- panels --- */

  it('opens the import dialog from the pitch', async () => {
    const { user } = setup();

    expect(importDialog().open).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Import LinkedIn PDF' }));

    expect(importDialog().open).toBe(true);
  });

  it('keeps the import button reachable once the form is in use', async () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(MID_JOB_SEEKER));
    const { user } = setup();

    // The hero is gone by now, so this is the toolbar copy of the button.
    await user.click(screen.getByRole('button', { name: 'Import LinkedIn PDF' }));

    expect(importDialog().open).toBe(true);
  });

  it('moves focus, not just the viewport, when a score row is clicked', async () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(MID_JOB_SEEKER));
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: /Jump to the Headline section/ }));

    // A keyboard user's next Tab has to land in the section they asked for.
    expect(headlineInput()).toHaveFocus();
  });

  it('points the hero button at the first field', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Start with my headline' }));

    expect(headlineInput()).toHaveFocus();
  });
});
