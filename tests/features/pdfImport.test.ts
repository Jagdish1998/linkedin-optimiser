import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MAX_PDF_BYTES,
  extractPdfText,
  importLinkedInPdf,
  parseLinkedInPdfText,
} from '../../src/features/import/pdfImport';
import { LINKEDIN_PDF_TEXT, SPARSE_PDF_TEXT, pdfWithExperience } from '../fixtures/pdfText';

/**
 * pdf.js is stubbed for the whole file.
 *
 * The real library wants a worker, a `canvas` binding, and a genuine PDF binary —
 * none of which belong in a unit test. `extractPdfText` is a thin adapter, so what
 * is worth testing is the contract it keeps with pdf.js: guard the size first,
 * walk every page, rebuild lines from `hasEOL`, and always release the worker.
 */
const cleanup = vi.fn();
const getPage = vi.fn();
const getDocument = vi.fn();
const destroy = vi.fn();
const globalWorkerOptions = { workerSrc: '' };

vi.mock('pdfjs-dist', () => ({
  get GlobalWorkerOptions() {
    return globalWorkerOptions;
  },
  getDocument: (...args: unknown[]) => getDocument(...args),
}));

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: '/mock-pdf.worker.mjs',
}));

/** Wires the stub to return `pages`, each an array of pdf.js-shaped text items. */
function stubPdf(pages: readonly { str?: unknown; hasEOL?: boolean }[][]): void {
  getPage.mockImplementation((pageNumber: number) =>
    Promise.resolve({
      getTextContent: () => Promise.resolve({ items: pages[pageNumber - 1] ?? [] }),
      cleanup,
    })
  );
  getDocument.mockReturnValue({
    promise: Promise.resolve({ numPages: pages.length, getPage }),
    destroy,
  });
}

/** A File whose reported size is a lie, so the guard can be tested for free. */
function fileOfSize(bytes: number): File {
  const file = new File(['x'], 'profile.pdf', { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
}

beforeEach(() => {
  vi.clearAllMocks();
  globalWorkerOptions.workerSrc = '';
});

describe('parseLinkedInPdfText: a complete export', () => {
  const parsed = parseLinkedInPdfText(LINKEDIN_PDF_TEXT);

  it('takes the headline from the line under the name, and not the name', () => {
    expect(parsed.headline).toBe('Data Analyst Intern at Acme Analytics · SQL & Python');
  });

  it('joins the Summary block into paragraphs', () => {
    expect(parsed.about).toBe(
      'I help teams find the story in their data.\n\n' +
        'Rebuilt our weekly reporting last year and cut the turnaround from three days to four hours.'
    );
  });

  it('reads Top Skills in order, without the duplicate LinkedIn emitted', () => {
    expect(parsed.skills).toEqual(['Python', 'SQL', 'Data Visualisation']);
  });

  it('splits experience on date lines, with the title above and employer above that', () => {
    expect(parsed.experience).toEqual([
      {
        id: 'pdf-1',
        title: 'Data Analyst Intern',
        organisation: 'Acme Analytics',
        description:
          'Rebuilt the weekly sales report in SQL, cutting turnaround from 3 days to 4 hours\n' +
          'Automated data quality checks across 12 pipelines, catching 40+ issues before release',
      },
      {
        id: 'pdf-2',
        title: 'Volunteer Analyst',
        organisation: 'Campus Data Club',
        description:
          'Ran weekly workshops on spreadsheet modelling for thirty-odd first-year students',
      },
    ]);
  });

  it('keeps one bullet per line, because the experience rules count lines', () => {
    expect(parsed.experience[0]?.description.split('\n')).toHaveLength(2);
  });

  it('drops the location line, the date line, and the page footer from descriptions', () => {
    const descriptions = parsed.experience.map((entry) => entry.description).join('\n');
    expect(descriptions).not.toContain('Bengaluru');
    expect(descriptions).not.toContain('June 2024');
    expect(descriptions).not.toContain('Page 1 of 2');
  });

  it('keeps nothing from the contact block or the LinkedIn URL', () => {
    const everything = [
      parsed.headline,
      parsed.about,
      ...parsed.skills,
      ...parsed.experience.map((e) => e.description),
    ].join('\n');
    expect(everything).not.toContain('linkedin.com');
    expect(everything).not.toContain('(LinkedIn)');
    expect(everything).not.toContain('priya.sharma@example.com');
  });

  it('says how many entries it split, since that is the guess most worth checking', () => {
    expect(parsed.warnings).toEqual([
      'Split the Experience section into 2 entries. Check the titles and organisations landed in the right fields — the PDF does not label them.',
    ]);
  });

  it('returns the raw text untouched, so a bad parse still leaves something to paste', () => {
    expect(parsed.rawText).toBe(LINKEDIN_PDF_TEXT);
  });
});

describe('parseLinkedInPdfText: heuristics', () => {
  it('collapses runs of whitespace inside a line', () => {
    const parsed = parseLinkedInPdfText(
      pdfWithExperience(['Acme', 'Analyst', '2020 - 2021', 'Did    the\tthing'])
    );
    expect(parsed.experience[0]?.description).toBe('Did the thing');
  });

  it('drops a trailing duration from a job title', () => {
    const parsed = parseLinkedInPdfText(
      pdfWithExperience([
        'Acme Analytics',
        'Data Analyst Intern (8 months)',
        'June 2024 - Present',
        'Wrote SQL',
      ])
    );
    expect(parsed.experience[0]?.title).toBe('Data Analyst Intern');
  });

  it('only treats a location line as metadata when it opens the description', () => {
    const parsed = parseLinkedInPdfText(
      pdfWithExperience([
        'Acme',
        'Analyst',
        '2020 - 2021',
        'Led the migration of twelve dashboards',
        'Remote, India',
      ])
    );
    expect(parsed.experience[0]?.description).toBe(
      'Led the migration of twelve dashboards\nRemote, India'
    );
  });

  it('keeps a long description line even though it contains commas', () => {
    const bullet =
      'Wrote the pipeline, tested it, shipped it, and then wrote the runbook for the next person';
    const parsed = parseLinkedInPdfText(
      pdfWithExperience(['Acme', 'Analyst', '2020 - 2021', bullet])
    );
    expect(parsed.experience[0]?.description).toBe(bullet);
  });

  it('reads an en dash as a date range separator', () => {
    const parsed = parseLinkedInPdfText(
      pdfWithExperience(['Acme', 'Analyst', 'Jan 2023 – May 2024', 'Shipped things'])
    );
    expect(parsed.experience).toHaveLength(1);
  });

  it('invents no entry when a date line has nothing around it', () => {
    const parsed = parseLinkedInPdfText(pdfWithExperience(['Jan 2020 - Jan 2021']));
    expect(parsed.experience).toEqual([]);
  });

  it('gives every entry a distinct id, because the form keys rows on it', () => {
    const parsed = parseLinkedInPdfText(LINKEDIN_PDF_TEXT);
    const ids = parsed.experience.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('merges a "Skills" section with "Top Skills" and drops overlong lines', () => {
    const text = [
      'Top Skills',
      'Python',
      'Skills',
      'Python',
      'SQL',
      'A '.repeat(40).trim(),
      'Languages',
      'English',
      'Priya Sharma',
      'Data Analyst',
      'Bengaluru, India',
      'Summary',
      'Hello.',
    ].join('\n');

    expect(parseLinkedInPdfText(text).skills).toEqual(['Python', 'SQL']);
  });

  /**
   * The regression these two guard is easy to miss, because every other fixture
   * here happens to have a Languages or Certifications block sitting between the
   * skills and the name. LinkedIn writes the whole sidebar before the main column,
   * so the name/headline/location lines land in whichever sidebar block came last
   * — and for a student with neither of those sections, that is Top Skills itself.
   */
  it('keeps the name and location out of skills when Top Skills is the last sidebar block', () => {
    const text = [
      'Contact',
      'asha.menon@example.com',
      'Top Skills',
      'Python',
      'SQL',
      'pandas',
      'Asha Menon',
      'Final-year Computer Science student | Python & SQL',
      'Bengaluru, Karnataka, India',
      'Summary',
      'I build small data tools.',
    ].join('\n');

    const parsed = parseLinkedInPdfText(text);
    expect(parsed.skills).toEqual(['Python', 'SQL', 'pandas']);
    expect(parsed.headline).toBe('Final-year Computer Science student | Python & SQL');
  });

  it('keeps the last skill when the profile has no location line under the name', () => {
    const text = [
      'Top Skills',
      'Python',
      'SQL',
      'Asha Menon',
      'Final-year Computer Science student | Python & SQL',
      'Summary',
      'I build small data tools.',
    ].join('\n');

    const parsed = parseLinkedInPdfText(text);
    expect(parsed.skills).toEqual(['Python', 'SQL']);
    expect(parsed.headline).toBe('Final-year Computer Science student | Python & SQL');
  });
});

describe('parseLinkedInPdfText: warnings', () => {
  it('names each missing section separately on a sparse export', () => {
    const { warnings, experience, skills, about } = parseLinkedInPdfText(SPARSE_PDF_TEXT);

    expect(skills).toEqual([]);
    expect(about).toBe('');
    expect(experience).toEqual([]);
    expect(warnings).toEqual([
      'No Top Skills section found in the PDF, so skills are empty. Add them by hand.',
      'No Summary section in the PDF — that usually means the About section is empty.',
      'Found an Experience section but no recognisable date ranges, so the roles could not be split up. Paste them in by hand.',
    ]);
  });

  it('reports a missing Experience section', () => {
    const text = ['Priya Sharma', 'Data Analyst', 'Bengaluru, India', '', 'Summary', 'Hello.'].join(
      '\n'
    );
    expect(parseLinkedInPdfText(text).warnings).toContain(
      'No Experience section found in the PDF.'
    );
  });

  it('reports an unreadable headline rather than guessing', () => {
    const text = ['Summary', 'Hello.'].join('\n');
    expect(parseLinkedInPdfText(text).warnings).toContain(
      'Could not identify the headline. It is the line directly under your name — paste it in.'
    );
  });

  it('returns empty fields and every warning for empty text, and never throws', () => {
    const parsed = parseLinkedInPdfText('');
    expect(parsed).toMatchObject({
      headline: '',
      about: '',
      experience: [],
      skills: [],
      rawText: '',
    });
    expect(parsed.warnings).toHaveLength(4);
  });
});

describe('extractPdfText', () => {
  it('refuses an oversized file before pdf.js is ever loaded', async () => {
    await expect(extractPdfText(fileOfSize(MAX_PDF_BYTES + 1))).rejects.toThrow(
      'larger than 10 MB'
    );
    expect(getDocument).not.toHaveBeenCalled();
  });

  it('accepts a file exactly at the limit', async () => {
    stubPdf([[{ str: 'Fine.' }]]);
    await expect(extractPdfText(fileOfSize(MAX_PDF_BYTES))).resolves.toBe('Fine.');
  });

  it('rebuilds lines from hasEOL and joins pages', async () => {
    stubPdf([
      [{ str: 'Priya ' }, { str: 'Sharma', hasEOL: true }, { str: 'Data Analyst', hasEOL: true }],
      [{ str: 'Experience', hasEOL: true }],
    ]);

    await expect(extractPdfText(fileOfSize(1024))).resolves.toBe(
      'Priya Sharma\nData Analyst\n\nExperience\n'
    );
  });

  it('ignores items with no string content', async () => {
    stubPdf([[{ str: 'Kept' }, { hasEOL: true }, { str: 42 }, { str: '!' }]]);
    await expect(extractPdfText(fileOfSize(1024))).resolves.toBe('Kept!');
  });

  it('points pdf.js at the bundled worker instead of a CDN', async () => {
    stubPdf([[{ str: 'x' }]]);
    await extractPdfText(fileOfSize(1024));
    expect(globalWorkerOptions.workerSrc).toBe('/mock-pdf.worker.mjs');
  });

  it('releases the page and the worker, so importing twice does not leak', async () => {
    stubPdf([[{ str: 'a' }], [{ str: 'b' }]]);
    await extractPdfText(fileOfSize(1024));
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('still releases the worker when a page fails', async () => {
    stubPdf([[{ str: 'a' }]]);
    getPage.mockRejectedValueOnce(new Error('corrupt page'));

    await expect(extractPdfText(fileOfSize(1024))).rejects.toThrow('corrupt page');
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});

describe('importLinkedInPdf', () => {
  it('explains the scan case when a PDF has no text layer', async () => {
    stubPdf([[{ str: '   ' }]]);
    const parsed = await importLinkedInPdf(fileOfSize(1024));

    expect(parsed.warnings).toEqual([
      'No text could be read from that PDF. If it is a scan or a screenshot there is no text layer to extract — use More → Save to PDF on your own LinkedIn profile to get one.',
    ]);
    expect(parsed).toMatchObject({
      headline: '',
      about: '',
      experience: [],
      skills: [],
      rawText: '',
    });
  });

  it('parses the extracted text end to end', async () => {
    stubPdf(LINKEDIN_PDF_TEXT.split('\n').map((line) => [{ str: line, hasEOL: true }]));
    const parsed = await importLinkedInPdf(fileOfSize(1024));

    expect(parsed.headline).toBe('Data Analyst Intern at Acme Analytics · SQL & Python');
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.skills).toContain('SQL');
  });
});
