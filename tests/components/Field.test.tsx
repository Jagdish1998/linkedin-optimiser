import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CheckField, SelectField, TextAreaField, TextField } from '../../src/components/ui/Field';
import { renderWithProviders } from '../helpers/render';

/**
 * These fields exist so an unlabelled control cannot be added to the app by
 * accident: the label is always rendered and always wired to a generated id.
 * That, and the `aria-describedby` plumbing, is what is tested here.
 */
describe('TextField', () => {
  it('wires the label to the input through a generated id', () => {
    renderWithProviders(<TextField label="Your headline" value="" onChange={vi.fn()} />);

    const input = screen.getByLabelText('Your headline');
    expect(input.id).toBeTruthy();
    expect(screen.getByText('Your headline').getAttribute('for')).toBe(input.id);
  });

  it('generates a different id per instance, so two fields do not share a label', () => {
    renderWithProviders(
      <>
        <TextField label="First" value="" onChange={vi.fn()} />
        <TextField label="Second" value="" onChange={vi.fn()} />
      </>
    );

    expect(screen.getByLabelText('First').id).not.toBe(screen.getByLabelText('Second').id);
  });

  it('describes the input with the hint', () => {
    renderWithProviders(
      <TextField
        label="Your headline"
        hint="Front-load the first 60 characters."
        value=""
        onChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Your headline')).toHaveAccessibleDescription(
      'Front-load the first 60 characters.'
    );
  });

  it('adds no aria-describedby at all when there is nothing to describe', () => {
    renderWithProviders(<TextField label="Bare" value="" onChange={vi.fn()} />);
    // Never the string "undefined", which is what naive interpolation produces.
    expect(screen.getByLabelText('Bare')).not.toHaveAttribute('aria-describedby');
  });

  it('reads out both the hint and the counter, in that order', () => {
    renderWithProviders(
      <TextField
        label="Headline"
        hint="Keep it specific."
        limit={{ hard: 220 }}
        value="Analyst"
        onChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Headline')).toHaveAccessibleDescription(
      'Keep it specific. 7 / 220'
    );
  });

  it('counts characters the way the engine does, by code point', () => {
    // Two code points, four UTF-16 units — an emoji must not count as 2.
    renderWithProviders(
      <TextField label="Headline" limit={{ hard: 220 }} value="🙂🙂" onChange={vi.fn()} />
    );
    expect(screen.getByText('2 / 220')).toBeInTheDocument();
  });

  it('groups the thousands in the cap, so 2600 does not read as 26 hundred', () => {
    renderWithProviders(
      <TextField label="About" limit={{ hard: 2600 }} value="" onChange={vi.fn()} />
    );
    expect(screen.getByText('0 / 2,600')).toBeInTheDocument();
  });

  it('stays quiet on an empty field rather than nagging immediately', () => {
    renderWithProviders(
      <TextField label="Headline" limit={{ hard: 220, min: 40 }} value="" onChange={vi.fn()} />
    );

    expect(screen.getByText('0 / 220')).toBeInTheDocument();
    expect(screen.queryByText(/more characters recommended/)).not.toBeInTheDocument();
  });

  it('nudges below the recommended minimum', () => {
    renderWithProviders(
      <TextField
        label="Headline"
        limit={{ hard: 220, min: 40 }}
        value={'x'.repeat(10)}
        onChange={vi.fn()}
      />
    );
    expect(screen.getByText(/30 more characters recommended/)).toBeInTheDocument();
  });

  it('says nothing once the field is long enough', () => {
    renderWithProviders(
      <TextField
        label="Headline"
        limit={{ hard: 220, min: 40 }}
        value={'x'.repeat(40)}
        onChange={vi.fn()}
      />
    );
    expect(screen.queryByText(/recommended/)).not.toBeInTheDocument();
  });

  it('escalates past the hard cap, because LinkedIn truncates there', () => {
    const { container } = renderWithProviders(
      <TextField
        label="Headline"
        limit={{ hard: 220, min: 40 }}
        value={'x'.repeat(225)}
        onChange={vi.fn()}
      />
    );

    expect(
      screen.getByText(/5 over the limit — LinkedIn will cut the end off/)
    ).toBeInTheDocument();
    expect(container.querySelector('[id$="-counter"]')).toHaveClass('text-critical-600');
  });

  it('shows no counter when no limit is given', () => {
    renderWithProviders(<TextField label="Role" value="Analyst" onChange={vi.fn()} />);
    expect(screen.queryByText(/\d+ \/ \d+/)).not.toBeInTheDocument();
  });

  it('passes the rest of the input props straight through', () => {
    renderWithProviders(
      <TextField
        label="Headline"
        value=""
        onChange={vi.fn()}
        placeholder="Data Analyst · SQL"
        disabled
      />
    );

    const input = screen.getByLabelText('Headline');
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('placeholder', 'Data Analyst · SQL');
  });
});

describe('TextAreaField', () => {
  it('is a textarea with the row count it was given', () => {
    renderWithProviders(
      <TextAreaField label="Your About section" rows={9} value="" onChange={vi.fn()} />
    );

    const area = screen.getByLabelText('Your About section');
    expect(area.tagName).toBe('TEXTAREA');
    expect(area).toHaveAttribute('rows', '9');
  });

  it('counts and nudges like the single-line field', () => {
    renderWithProviders(
      <TextAreaField
        label="About"
        limit={{ hard: 2600, min: 400 }}
        value={'x'.repeat(120)}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByText('120 / 2,600')).toBeInTheDocument();
    expect(screen.getByText(/280 more characters recommended/)).toBeInTheDocument();
  });
});

describe('SelectField', () => {
  it('labels the select and renders its options', () => {
    renderWithProviders(
      <SelectField label="Target role" value="" onChange={vi.fn()}>
        <option value="">Not specified</option>
        <option value="data-analytics">Data analytics</option>
      </SelectField>
    );

    expect(screen.getByLabelText('Target role')).toHaveValue('');
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('describes the select with its hint', () => {
    renderWithProviders(
      <SelectField
        label="Target role"
        hint="Used for keyword coverage."
        value=""
        onChange={vi.fn()}
      >
        <option value="">Not specified</option>
      </SelectField>
    );

    expect(screen.getByLabelText('Target role')).toHaveAccessibleDescription(
      'Used for keyword coverage.'
    );
  });
});

describe('CheckField', () => {
  it('is a real checkbox, clickable by its label', async () => {
    const onChange = vi.fn();
    const { user } = renderWithProviders(
      <CheckField label="I have a profile photo" checked={false} onChange={onChange} />
    );

    await user.click(screen.getByText('I have a profile photo'));

    expect(onChange).toHaveBeenCalled();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  it('reflects the checked state it is given', () => {
    renderWithProviders(<CheckField label="Done" checked onChange={vi.fn()} />);
    expect(screen.getByLabelText('Done')).toBeChecked();
  });

  it('describes the checkbox with its hint', () => {
    renderWithProviders(
      <CheckField
        label="Open to Work"
        hint="The green frame around your photo."
        checked={false}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Open to Work')).toHaveAccessibleDescription(
      'The green frame around your photo.'
    );
  });
});
