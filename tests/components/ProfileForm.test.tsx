import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LIMITS } from '../../src/core/data/limits';
import { AUDIENCE_LABELS } from '../../src/core/scoring';
import type { AudienceMode, ProfileInput } from '../../src/core/types';
import { ProfileForm } from '../../src/features/analyzer/ProfileForm';
import { MID_JOB_SEEKER, profile as makeProfile } from '../fixtures/profiles';
import { renderWithProviders, reportFor } from '../helpers/render';

/**
 * A stateful parent, because the form is fully controlled. Reports come from the
 * real engine so the section score pips are the numbers a user would see.
 */
function Harness({
  initial = makeProfile(),
  initialMode = 'jobSeeker' as AudienceMode,
  onProfile,
  onMode,
}: {
  initial?: ProfileInput;
  initialMode?: AudienceMode;
  onProfile?: (profile: ProfileInput) => void;
  onMode?: (mode: AudienceMode) => void;
}) {
  const [profile, setProfile] = useState(initial);
  const [mode, setMode] = useState(initialMode);

  return (
    <ProfileForm
      profile={profile}
      mode={mode}
      report={reportFor(profile, mode)}
      onChange={(next) => {
        setProfile(next);
        onProfile?.(next);
      }}
      onModeChange={(next) => {
        setMode(next);
        onMode?.(next);
      }}
    />
  );
}

/** Matches a radio by its visible audience label, whatever the copy says. */
const radio = (mode: AudienceMode) => new RegExp(AUDIENCE_LABELS[mode].label);

describe('ProfileForm', () => {
  it('labels every control, so nothing is reachable only by placeholder', () => {
    renderWithProviders(<Harness />);

    expect(screen.getByLabelText('Your headline')).toBeInTheDocument();
    expect(screen.getByLabelText('Your About section')).toBeInTheDocument();
    expect(screen.getByLabelText('Target role')).toBeInTheDocument();
    expect(screen.getByLabelText('Skills')).toBeInTheDocument();
    expect(screen.getByLabelText('Recommendations received')).toBeInTheDocument();
  });

  it('reports each keystroke to the parent', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(<Harness onProfile={onProfile} />);

    await user.type(screen.getByLabelText('Your headline'), 'Data Analyst');

    expect(screen.getByLabelText('Your headline')).toHaveValue('Data Analyst');
    expect(onProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({ headline: 'Data Analyst' })
    );
  });

  it('counts characters against the LinkedIn cap', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.type(screen.getByLabelText('Your headline'), 'Data Analyst');

    expect(screen.getByText(`12 / ${LIMITS.headline.hard}`)).toBeInTheDocument();
  });

  // The counter renders as "7 / 220 · <note>", with the note in a nested span
  // prefixed by "· ", so these match on a substring rather than the whole node.
  it('nudges rather than errors when a field is under the recommended length', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.type(screen.getByLabelText('Your headline'), 'Analyst');

    expect(
      screen.getByText(
        new RegExp(`${LIMITS.headline.minRecommended - 7} more characters recommended`)
      )
    ).toBeInTheDocument();
  });

  it('says how far over the hard limit a pasted headline is', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.click(screen.getByLabelText('Your headline'));
    await user.paste('x'.repeat(LIMITS.headline.hard + 3));

    expect(screen.getByText(/3 over the limit/)).toBeInTheDocument();
  });

  it('offers the audience as a radio group, with the current one checked', () => {
    renderWithProviders(<Harness />);
    const group = screen.getByRole('radiogroup', { name: 'Audience' });

    expect(within(group).getAllByRole('radio')).toHaveLength(4);
    expect(within(group).getByRole('radio', { name: radio('jobSeeker') })).toBeChecked();
  });

  it('changes audience on click, and reweights the checklist with it', async () => {
    const onMode = vi.fn();
    const { user } = renderWithProviders(<Harness onMode={onMode} />);

    expect(screen.getByLabelText('Open to Work is switched on')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: radio('recruiter') }));

    expect(onMode).toHaveBeenCalledWith('recruiter');
    expect(screen.getByLabelText('My Hiring frame is switched on')).toBeInTheDocument();
    expect(screen.queryByLabelText('Open to Work is switched on')).not.toBeInTheDocument();
  });

  it('moves the audience selection with the arrow keys', async () => {
    const { user } = renderWithProviders(<Harness />);

    screen.getByRole('radio', { name: radio('jobSeeker') }).focus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('radio', { name: radio('professional') })).toBeChecked();
  });

  it('starts with the target role unset rather than guessing one', () => {
    renderWithProviders(<Harness />);
    expect(screen.getByLabelText('Target role')).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Not specified' })).toBeInTheDocument();
  });

  it('groups the role options, so a 24-track list stays navigable', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.selectOptions(screen.getByLabelText('Target role'), 'data-analytics');

    expect(screen.getByLabelText('Target role')).toHaveValue('data-analytics');
  });

  it('invites the most recent role first when there is no experience yet', () => {
    renderWithProviders(<Harness />);

    expect(screen.getByText(/No entries yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add an entry' })).toBeInTheDocument();
  });

  it('adds an entry with a fresh id and labels the first one "Most recent"', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(<Harness onProfile={onProfile} />);

    await user.click(screen.getByRole('button', { name: 'Add an entry' }));

    expect(screen.getByText('Most recent')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add another entry' })).toBeInTheDocument();
    expect(onProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({ experience: [expect.objectContaining({ id: 'entry-1' })] })
    );
  });

  it('does not reuse an id that is already taken', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(
      <Harness
        initial={makeProfile({
          experience: [{ id: 'entry-1', title: '', organisation: '', description: '' }],
        })}
        onProfile={onProfile}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add another entry' }));

    const ids = (onProfile.mock.lastCall?.[0] as ProfileInput).experience.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('edits only the entry that was typed in', async () => {
    const { user } = renderWithProviders(<Harness initial={MID_JOB_SEEKER} />);
    const [first, second] = screen.getAllByLabelText('Job title');

    await user.clear(first!);
    await user.type(first!, 'Senior Data Analyst');

    expect(first).toHaveValue('Senior Data Analyst');
    expect(second).toHaveValue('Analytics Intern');
  });

  it('removes the entry whose Remove button was pressed', async () => {
    const { user } = renderWithProviders(<Harness initial={MID_JOB_SEEKER} />);

    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0]!);

    expect(screen.getAllByLabelText('Job title')).toHaveLength(1);
    expect(screen.getByLabelText('Job title')).toHaveValue('Analytics Intern');
  });

  it('toggles a checklist answer without disturbing the others', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(<Harness onProfile={onProfile} />);

    await user.click(screen.getByLabelText('I have a profile photo'));

    expect(screen.getByLabelText('I have a profile photo')).toBeChecked();
    expect(screen.getByLabelText('I have a background banner')).not.toBeChecked();
    expect((onProfile.mock.lastCall?.[0] as ProfileInput).checklist).toMatchObject({
      hasPhoto: true,
      hasBanner: false,
    });
  });

  it('reads an emptied recommendation count as 0 rather than NaN', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(
      <Harness
        initial={makeProfile({ checklist: { ...makeProfile().checklist, recommendationCount: 3 } })}
        onProfile={onProfile}
      />
    );

    await user.clear(screen.getByLabelText('Recommendations received'));

    expect((onProfile.mock.lastCall?.[0] as ProfileInput).checklist.recommendationCount).toBe(0);
  });

  it('clamps an implausible recommendation count', async () => {
    const onProfile = vi.fn();
    const { user } = renderWithProviders(<Harness onProfile={onProfile} />);

    await user.type(screen.getByLabelText('Recommendations received'), '4321');

    expect((onProfile.mock.lastCall?.[0] as ProfileInput).checklist.recommendationCount).toBe(99);
  });

  it('puts a score out of 100 beside every section heading', () => {
    renderWithProviders(<Harness initial={MID_JOB_SEEKER} />);
    expect(screen.getAllByText('/100')).toHaveLength(5);
  });

  it('shows the engine’s own number, not a rounded-up placeholder', () => {
    const { container } = renderWithProviders(<Harness />);
    const headline = container.querySelector<HTMLElement>('#section-headline')!;

    // An empty headline really does score 0 — the pip does not hide that.
    expect(within(headline).getByText('0')).toBeInTheDocument();
  });

  it('carries the jump-target ids the score panel links to', () => {
    const { container } = renderWithProviders(<Harness />);

    for (const section of ['headline', 'about', 'experience', 'skills', 'completeness']) {
      expect(container.querySelector(`#section-${section}`)).not.toBeNull();
    }
  });
});
