import { useState } from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LIMITS } from '../../src/core/data/limits';
import { SkillsInput } from '../../src/features/analyzer/SkillsInput';
import { renderWithProviders } from '../helpers/render';

/**
 * The chip input is controlled, so most of these need a parent that actually
 * holds the state — testing it against a static `skills` prop would only prove
 * that `onChange` fired, not that the list ends up right.
 */
function Harness({
  initial = [] as string[],
  onChange,
}: {
  initial?: string[];
  onChange?: (skills: string[]) => void;
}) {
  const [skills, setSkills] = useState(initial);
  return (
    <SkillsInput
      skills={skills}
      onChange={(next) => {
        setSkills(next);
        onChange?.(next);
      }}
    />
  );
}

const input = () => screen.getByLabelText('Skills');

/** The chips in order, read off the label of each chip's remove button. */
const chips = () =>
  screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => (button.textContent ?? '').replace(/^Remove /, ''));

describe('SkillsInput', () => {
  it('renders each skill as a chip with its own remove button', () => {
    renderWithProviders(<Harness initial={['Python', 'SQL']} />);
    expect(chips()).toEqual(['Python', 'SQL']);
    expect(screen.getByRole('button', { name: 'Remove Python' })).toBeInTheDocument();
  });

  it('commits on Enter and clears the draft', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.type(input(), 'Python{Enter}');

    expect(chips()).toEqual(['Python']);
    expect(input()).toHaveValue('');
  });

  it('commits on a comma, without leaving the comma in the chip', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.type(input(), 'Python,');

    expect(chips()).toEqual(['Python']);
    expect(input()).toHaveValue('');
  });

  it('splits a pasted list, which is how skills come off LinkedIn', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.click(input());
    // Commas and semicolons both split. A single-line input strips newlines on
    // paste before the component ever sees them, so they are not tested here.
    await user.paste('React, TypeScript; SQL');
    await user.tab();

    expect(chips()).toEqual(['React', 'TypeScript', 'SQL']);
  });

  it('commits on blur, so a half-typed skill is not silently lost', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.type(input(), 'Power BI');
    await user.tab();

    expect(chips()).toEqual(['Power BI']);
  });

  it('rejects a duplicate that differs only in punctuation or case', async () => {
    const { user } = renderWithProviders(<Harness initial={['Node.js']} />);
    await user.type(input(), 'nodejs{Enter}');
    await user.type(input(), 'NODE JS{Enter}');

    expect(chips()).toEqual(['Node.js']);
  });

  it('ignores an empty commit rather than adding a blank chip', async () => {
    const onChange = vi.fn();
    const { user } = renderWithProviders(<Harness onChange={onChange} />);
    await user.type(input(), '   {Enter}');

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('button', { name: /^Remove / })).toHaveLength(0);
  });

  it('removes the last chip on Backspace in an empty field', async () => {
    const { user } = renderWithProviders(<Harness initial={['Python', 'SQL']} />);
    await user.click(input());
    await user.keyboard('{Backspace}');

    expect(chips()).toEqual(['Python']);
  });

  it('leaves the chips alone when Backspace has text to delete', async () => {
    const { user } = renderWithProviders(<Harness initial={['Python']} />);
    await user.type(input(), 'SQ');
    await user.keyboard('{Backspace}');

    expect(chips()).toEqual(['Python']);
    expect(input()).toHaveValue('S');
  });

  it('returns focus to the field after a removal, so the next one is one click', async () => {
    const { user } = renderWithProviders(<Harness initial={['Python', 'SQL']} />);
    await user.click(screen.getByRole('button', { name: 'Remove Python' }));

    expect(chips()).toEqual(['SQL']);
    expect(input()).toHaveFocus();
  });

  it('counts against LinkedIn’s cap and flags a thin list', () => {
    renderWithProviders(<Harness initial={['Python']} />);
    expect(screen.getByText(`1 / ${LIMITS.skills.hard}`)).toBeInTheDocument();
  });

  it('stops at the hard cap and says why the field is disabled', async () => {
    const many = Array.from({ length: LIMITS.skills.hard + 5 }, (_, index) => `Skill ${index + 1}`);
    const { user } = renderWithProviders(<Harness />);
    await user.click(input());
    await user.paste(many.join(', '));
    await user.tab();

    expect(chips()).toHaveLength(LIMITS.skills.hard);
    expect(input()).toBeDisabled();
    expect(input()).toHaveAttribute(
      'placeholder',
      `You have hit LinkedIn's limit of ${LIMITS.skills.hard}`
    );
  });

  it('describes the field with the hint, so the pinned-three advice is announced', () => {
    renderWithProviders(<Harness />);
    expect(input()).toHaveAccessibleDescription(/first 3 are the ones people see/);
  });
});
