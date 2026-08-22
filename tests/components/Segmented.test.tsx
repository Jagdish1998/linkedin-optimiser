import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Segmented, type SegmentedOption } from '../../src/components/ui/Segmented';
import { renderWithProviders } from '../helpers/render';

type Size = 'sm' | 'md' | 'lg';

const OPTIONS: readonly SegmentedOption<Size>[] = [
  { value: 'sm', label: 'Small', description: 'Tight' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' },
];

function Harness({
  initial = 'md' as Size,
  onChange,
}: {
  initial?: Size;
  onChange?: (value: Size) => void;
}) {
  const [value, setValue] = useState<Size>(initial);
  return (
    <Segmented
      label="Size"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const group = () => screen.getByRole('radiogroup', { name: 'Size' });
const option = (name: string) => screen.getByRole('radio', { name: new RegExp(name) });

/**
 * The point of this component is that it is a *real* radio group — the version it
 * replaced was a row of plain buttons, which told a screen reader nothing about
 * which one was active. Most of these tests are that contract.
 */
describe('Segmented', () => {
  it('is a labelled radio group with one radio per option', () => {
    renderWithProviders(<Harness />);
    expect(within(group()).getAllByRole('radio')).toHaveLength(3);
  });

  it('marks the current value as checked, and only that one', () => {
    renderWithProviders(<Harness />);

    expect(option('Medium')).toBeChecked();
    expect(option('Small')).not.toBeChecked();
    expect(option('Large')).not.toBeChecked();
  });

  it('reports a click and moves the selection', async () => {
    const onChange = vi.fn();
    const { user } = renderWithProviders(<Harness onChange={onChange} />);

    await user.click(option('Large'));

    expect(onChange).toHaveBeenCalledWith('lg');
    expect(option('Large')).toBeChecked();
  });

  it('is a single tab stop, with a roving tabindex', async () => {
    const { user } = renderWithProviders(
      <>
        <button>before</button>
        <Harness />
        <button>after</button>
      </>
    );

    expect(option('Medium')).toHaveAttribute('tabindex', '0');
    expect(option('Small')).toHaveAttribute('tabindex', '-1');

    screen.getByRole('button', { name: 'before' }).focus();
    await user.tab();
    expect(option('Medium')).toHaveFocus();

    // One more tab leaves the group entirely rather than visiting each option.
    await user.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  it('selects as it moves right, which is what a radio group does', async () => {
    const { user } = renderWithProviders(<Harness />);
    option('Medium').focus();

    await user.keyboard('{ArrowRight}');

    expect(option('Large')).toBeChecked();
    expect(option('Large')).toHaveFocus();
  });

  it('moves left too, and treats up/down the same as left/right', async () => {
    const { user } = renderWithProviders(<Harness />);
    option('Medium').focus();

    await user.keyboard('{ArrowLeft}');
    expect(option('Small')).toBeChecked();

    await user.keyboard('{ArrowDown}');
    expect(option('Medium')).toBeChecked();

    await user.keyboard('{ArrowUp}');
    expect(option('Small')).toBeChecked();
  });

  it('wraps at both ends rather than dead-ending', async () => {
    const { user } = renderWithProviders(<Harness initial="lg" />);
    option('Large').focus();

    await user.keyboard('{ArrowRight}');
    expect(option('Small')).toBeChecked();

    await user.keyboard('{ArrowLeft}');
    expect(option('Large')).toBeChecked();
  });

  it('jumps to the first and last option with Home and End', async () => {
    const { user } = renderWithProviders(<Harness />);
    option('Medium').focus();

    await user.keyboard('{End}');
    expect(option('Large')).toBeChecked();

    await user.keyboard('{Home}');
    expect(option('Small')).toBeChecked();
  });

  it('folds the description into the accessible name, when there is one', () => {
    renderWithProviders(<Harness />);

    // No space between the two: jsdom does not apply the `block` display that
    // makes a real browser insert one. The point is that the description is part
    // of the name at all, so a reader hears "Tight", not just "Small".
    expect(option('Small')).toHaveAccessibleName('SmallTight');
    expect(option('Medium')).toHaveAccessibleName('Medium');
  });
});
