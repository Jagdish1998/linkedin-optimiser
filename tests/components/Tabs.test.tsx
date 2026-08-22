import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TabPanel, Tabs, TabsProvider } from '../../src/components/ui/Tabs';
import { renderWithProviders } from '../helpers/render';

type Style = 'plain' | 'metric' | 'story';

const ITEMS = [
  { value: 'plain' as Style, label: 'Plain' },
  { value: 'metric' as Style, label: 'Metric-led' },
  { value: 'story' as Style, label: 'Story' },
];

function Harness({ withProvider = true }: { withProvider?: boolean }) {
  const [value, setValue] = useState<Style>('plain');
  const body = (
    <>
      <Tabs label="Headline rewrite style" items={ITEMS} value={value} onChange={setValue} />
      <TabPanel value={value}>Content for {value}</TabPanel>
    </>
  );
  return withProvider ? <TabsProvider>{body}</TabsProvider> : <div>{body}</div>;
}

const tab = (name: string) => screen.getByRole('tab', { name });

describe('Tabs', () => {
  it('is a labelled tablist with one tab per item', () => {
    renderWithProviders(<Harness />);
    const list = screen.getByRole('tablist', { name: 'Headline rewrite style' });

    expect(within(list).getAllByRole('tab')).toHaveLength(3);
  });

  it('marks exactly one tab selected', () => {
    renderWithProviders(<Harness />);

    expect(tab('Plain')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Metric-led')).toHaveAttribute('aria-selected', 'false');
  });

  it('switches panel content on click', async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.click(tab('Story'));

    expect(tab('Story')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Content for story');
  });

  it('points aria-controls at the panel that actually exists', () => {
    renderWithProviders(<Harness />);
    const panel = screen.getByRole('tabpanel');

    // The shared id namespace is the whole reason `TabsProvider` exists: without
    // it the list and the panel get different `useId` prefixes and this link
    // silently dangles.
    expect(tab('Plain')).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', tab('Plain').id);
  });

  it('needs the provider — without it the two halves get different id prefixes', () => {
    renderWithProviders(<Harness withProvider={false} />);

    // Without the provider the two halves generate independent prefixes, so the
    // link is expected to be broken — this test documents why the provider is
    // not optional.
    const panel = screen.getByRole('tabpanel');
    expect(tab('Plain').getAttribute('aria-controls')).not.toBe(panel.id);
  });

  it('is one tab stop, with the selected tab tabbable', () => {
    renderWithProviders(<Harness />);

    expect(tab('Plain')).toHaveAttribute('tabindex', '0');
    expect(tab('Story')).toHaveAttribute('tabindex', '-1');
  });

  it('moves and selects with the arrow keys', async () => {
    const { user } = renderWithProviders(<Harness />);
    tab('Plain').focus();

    await user.keyboard('{ArrowRight}');
    expect(tab('Metric-led')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Metric-led')).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(tab('Plain')).toHaveAttribute('aria-selected', 'true');
  });

  it('wraps around both ends', async () => {
    const { user } = renderWithProviders(<Harness />);
    tab('Plain').focus();

    await user.keyboard('{ArrowLeft}');
    expect(tab('Story')).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowRight}');
    expect(tab('Plain')).toHaveAttribute('aria-selected', 'true');
  });

  it('jumps to the ends with Home and End', async () => {
    const { user } = renderWithProviders(<Harness />);
    tab('Plain').focus();

    await user.keyboard('{End}');
    expect(tab('Story')).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(tab('Plain')).toHaveAttribute('aria-selected', 'true');
  });

  it('leaves other keys to the browser', async () => {
    const onChange = vi.fn();
    const { user } = renderWithProviders(
      <TabsProvider>
        <Tabs label="Style" items={ITEMS} value="plain" onChange={onChange} />
      </TabsProvider>
    );
    tab('Plain').focus();

    await user.keyboard('{ArrowDown}');

    expect(onChange).not.toHaveBeenCalled();
  });

  it('lets a keyboard user tab from the list into the panel', () => {
    renderWithProviders(<Harness />);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('tabindex', '0');
  });
});
