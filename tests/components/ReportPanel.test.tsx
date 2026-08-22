import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEVERITIES, type Report } from '../../src/core/types';
import { ReportPanel } from '../../src/features/analyzer/ReportPanel';
import { decodeShareLink } from '../../src/lib/shareLink';
import { SEVERITY_LABEL } from '../../src/lib/tone';
import { WEAK_STUDENT } from '../fixtures/profiles';
import { renderWithProviders, reportFor } from '../helpers/render';

/**
 * `downloadFile` is the one thing in this panel's reach that needs a real
 * browser — jsdom implements neither `URL.createObjectURL` nor a click that
 * saves a file. Only that function is replaced; `toMarkdown`, `toJson` and
 * `exportFilename` stay real, so these tests still assert what would land on
 * the user's disk rather than that some function was called.
 */
const downloadFile = vi.fn();
vi.mock('../../src/lib/export', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/export')>();
  return {
    ...actual,
    downloadFile: (filename: string, contents: string, mime: string) =>
      downloadFile(filename, contents, mime),
  };
});

const REPORT = reportFor(WEAK_STUDENT);

function setup(report: Report = REPORT) {
  const onJumpToSection = vi.fn();
  const onClearData = vi.fn();
  return {
    report,
    onJumpToSection,
    onClearData,
    ...renderWithProviders(
      <ReportPanel
        report={report}
        profile={WEAK_STUDENT}
        onJumpToSection={onJumpToSection}
        onClearData={onClearData}
      />
    ),
  };
}

const countOf = (report: Report, severity: string) =>
  report.findings.filter((finding) => finding.severity === severity).length;

/** The download's second argument, for whichever format was clicked last. */
const lastContents = () => String(downloadFile.mock.calls.at(-1)?.[1]);

/** The card holding the grouped findings, as a scope for `within`. */
const findingsCard = () =>
  screen
    .getByRole('heading', { name: 'Everything we found' })
    .closest('.rounded-card') as HTMLElement;

describe('ReportPanel', () => {
  beforeEach(() => {
    downloadFile.mockClear();
  });

  it('leads with the overall score and grade', () => {
    setup();
    expect(screen.getByText(`Grade ${REPORT.grade} · ${REPORT.overall}/100`)).toBeInTheDocument();
  });

  it('breaks the score down into one row per section, in the engine’s order', () => {
    setup();

    const rows = screen.getAllByRole('button', { name: /Jump to the .* section of the form/ });

    expect(rows).toHaveLength(REPORT.sections.length);
    // Asserted positionally: the row order is the weighting order, and a panel
    // that reordered them would be misleading about what matters most.
    REPORT.sections.forEach((section, index) => {
      expect(rows[index]).toHaveTextContent(section.label);
    });
  });

  it('sends the user back to the right part of the form', async () => {
    const { user, onJumpToSection } = setup();

    await user.click(screen.getByRole('button', { name: /Jump to the Headline section/ }));

    expect(onJumpToSection).toHaveBeenCalledWith('headline');
  });

  /* ------------------------------------------------------------- exports --- */

  it('downloads Markdown under a score-stamped filename', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Markdown' }));

    expect(downloadFile).toHaveBeenCalledWith(
      `linkedin-report-${REPORT.overall}-${REPORT.grade.toLowerCase()}.md`,
      expect.any(String),
      'text/markdown'
    );
    expect(lastContents()).toContain('# LinkedIn profile report');
    expect(lastContents()).toContain(REPORT.findings[0]!.title);
  });

  it('downloads JSON that carries the profile back with it', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'JSON' }));

    expect(downloadFile).toHaveBeenCalledWith(
      `linkedin-report-${REPORT.overall}-${REPORT.grade.toLowerCase()}.json`,
      expect.any(String),
      'application/json'
    );
    // The point of the JSON export is reproducibility, so the profile has to be
    // in there — a report without its input cannot be re-run.
    const parsed = JSON.parse(lastContents()) as { version: number; profile: { headline: string } };
    expect(parsed.version).toBe(1);
    expect(parsed.profile.headline).toBe(WEAK_STUDENT.headline);
  });

  /* ---------------------------------------------------------- share link --- */

  it('copies a share link that round-trips the whole profile', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Copy share link' }));

    const url = await navigator.clipboard.readText();
    // In the fragment, never the query string — see the note in shareLink.ts.
    expect(url).toContain('#p=');
    const decoded = decodeShareLink(new URL(url).hash);
    expect(decoded?.profile.headline).toBe(WEAK_STUDENT.headline);
    expect(decoded?.mode).toBe(REPORT.mode);
  });

  it('says out loud that a share link is not private', async () => {
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: 'Copy share link' }));

    expect(
      await screen.findByText('Link copied. Anyone with it can see this profile draft.')
    ).toBeInTheDocument();
  });

  it('reports a blocked clipboard rather than pretending it worked', async () => {
    const { user } = setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));

    await user.click(screen.getByRole('button', { name: 'Copy share link' }));

    expect(
      await screen.findByText('Could not copy the link — your browser blocked clipboard access')
    ).toBeInTheDocument();
  });

  it('hands the clear-data decision to the parent', async () => {
    const { user, onClearData } = setup();

    await user.click(screen.getByRole('button', { name: 'Clear my data' }));

    expect(onClearData).toHaveBeenCalledTimes(1);
  });

  it('keeps the action row out of a printed report', () => {
    const { container } = setup();
    const actions = container.querySelector('.no-print');

    expect(actions).not.toBeNull();
    expect(
      within(actions as HTMLElement).getByRole('button', { name: 'Markdown' })
    ).toBeInTheDocument();
  });

  /* ----------------------------------------------------------- top fixes --- */

  it('numbers the highest-impact fixes', () => {
    const { container } = setup();
    const list = container.querySelector('ol') as HTMLElement;

    expect(screen.getByText('Start here')).toBeInTheDocument();
    expect(within(list).getAllByRole('listitem')).toHaveLength(REPORT.topFixes.length);
    expect(within(list).getByText('1')).toBeInTheDocument();
    expect(within(list).getByText(REPORT.topFixes[0]!.title)).toBeInTheDocument();
    expect(within(list).getByText(REPORT.topFixes[0]!.fix)).toBeInTheDocument();
  });

  it('drops "Start here" when there is nothing worth starting on', () => {
    setup({ ...REPORT, topFixes: [] });
    expect(screen.queryByText('Start here')).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------ findings --- */

  it('groups the findings worst-first, with a count on each group', () => {
    setup();

    // Read the group headers off the DOM in document order: the severity labels
    // also appear on every badge, so a name lookup cannot prove the ordering.
    // Scoped to the findings card, because the keyword and rewrite panels below
    // use `h4` for their own subheadings.
    const headers = Array.from(findingsCard().querySelectorAll('h4')).map(
      (node) => node.textContent
    );
    const expected = SEVERITIES.filter((severity) => countOf(REPORT, severity) > 0).map(
      (severity) => `${SEVERITY_LABEL[severity]}${countOf(REPORT, severity)}`
    );

    expect(headers).toEqual(expected);
  });

  it('shows the total number of findings', () => {
    setup();
    expect(screen.getByText(`${REPORT.findings.length} total`)).toBeInTheDocument();
  });

  it('opens critical findings on arrival and leaves the milder ones closed', () => {
    setup();
    const critical = REPORT.findings.find((finding) => finding.severity === 'critical')!;
    const milder = REPORT.findings.find((finding) => finding.severity !== 'critical')!;

    // Addressed by panel id rather than by accessible name: finding titles carry
    // regex-special characters, and the id is the component's own contract.
    expect(document.getElementById(`finding-panel-${critical.id}`)).toBeVisible();
    expect(document.getElementById(`finding-panel-${milder.id}`)).not.toBeVisible();
  });

  it('celebrates a clean report instead of showing an empty list', () => {
    // No real fixture scores a perfect pass, so the all-clear state is built by
    // hand — it is a state users do reach once they have worked through the list.
    setup({
      ...REPORT,
      findings: [],
      topFixes: [],
      sections: REPORT.sections.map((section) => ({ ...section, findings: [] })),
    });

    expect(screen.getByText('All clear')).toBeInTheDocument();
    expect(screen.getByText(/Every check passed/)).toBeInTheDocument();
    expect(screen.queryByText(/\d+ total/)).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------ assembly --- */

  it('assembles the keyword and rewrite panels too', () => {
    setup();

    expect(screen.getByText('Keyword coverage')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Headline rewrite style' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'About rewrite style' })).toBeInTheDocument();
  });
});
