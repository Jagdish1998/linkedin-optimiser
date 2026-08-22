import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ImportDialog } from '../../src/features/import/ImportDialog';
import type { ParsedProfile } from '../../src/features/import/pdfImport';
import { renderWithProviders } from '../helpers/render';

/**
 * The parser itself is covered in `tests/features/pdfImport.test.ts`. Here it is
 * mocked, so these tests are about the three-step flow — choose, review, apply —
 * and about the review step being impossible to skip.
 */
const importLinkedInPdf = vi.fn<(file: File) => Promise<ParsedProfile>>();
vi.mock('../../src/features/import/pdfImport', () => ({
  importLinkedInPdf: (file: File) => importLinkedInPdf(file),
}));

function parsed(overrides: Partial<ParsedProfile> = {}): ParsedProfile {
  return {
    headline: 'Data Analyst at Acme · SQL & Python',
    about: 'I turn messy retail data into decisions.',
    experience: [
      {
        id: 'pdf-1',
        title: 'Data Analyst',
        organisation: 'Acme',
        description: 'Built dashboards.',
      },
    ],
    skills: ['SQL', 'Python'],
    warnings: [],
    rawText: 'Data Analyst at Acme',
    ...overrides,
  };
}

const pdf = (name = 'profile.pdf', type = 'application/pdf') =>
  new File(['%PDF-1.7'], name, { type });

const dropzoneText = 'Drop your PDF here, or click to choose';
/** The wrapping `<label>` is what carries the drag handlers. */
const dropzone = () => screen.getByText(dropzoneText).closest('label')!;
/** `getByLabelText` resolves to the control the label wraps, i.e. the input. */
const fileInput = () => screen.getByLabelText(new RegExp(dropzoneText)) as HTMLInputElement;
const dialog = (container: HTMLElement) => container.querySelector('dialog')!;

/**
 * Drops a file rather than choosing one, for the cases `userEvent.upload` cannot
 * reach: it filters files against the input's `accept` attribute, which is
 * exactly the check the component is being tested for here.
 */
const drop = (file: File) => fireEvent.drop(dropzone(), { dataTransfer: { files: [file] } });

describe('ImportDialog', () => {
  beforeEach(() => {
    importLinkedInPdf.mockReset();
    importLinkedInPdf.mockResolvedValue(parsed());
  });

  it('is closed until it is opened', () => {
    const { container } = renderWithProviders(
      <ImportDialog open={false} onClose={vi.fn()} onApply={vi.fn()} />
    );
    expect(dialog(container).open).toBe(false);
  });

  it('opens as a modal, named by its heading', () => {
    const { container } = renderWithProviders(
      <ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />
    );

    expect(dialog(container).open).toBe(true);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Import from your LinkedIn PDF');
  });

  it('says up front that the file stays in the browser', () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);
    expect(
      screen.getByText('Read in your browser. The file is never uploaded anywhere.')
    ).toBeInTheDocument();
  });

  it('spells out how to get the PDF out of LinkedIn', () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    expect(screen.getByText(/Open your own LinkedIn profile/)).toBeInTheDocument();
    expect(screen.getByText('Save to PDF')).toBeInTheDocument();
  });

  it('parses a chosen file and shows what it read before anything is applied', async () => {
    const onApply = vi.fn();
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={onApply} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findByText('Here is what we read')).toBeInTheDocument();
    expect(screen.getByText('Data Analyst at Acme · SQL & Python')).toBeInTheDocument();
    expect(screen.getByText('Data Analyst · Acme')).toBeInTheDocument();
    expect(screen.getByText('SQL, Python')).toBeInTheDocument();
    // Nothing reaches the form until the user says so.
    expect(onApply).not.toHaveBeenCalled();
  });

  it('takes a dropped file too', async () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    drop(pdf());

    expect(await screen.findByText('Here is what we read')).toBeInTheDocument();
  });

  it('highlights the dropzone while a file is over it', () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    fireEvent.dragOver(dropzone());
    expect(dropzone()).toHaveClass('border-brand-500');

    fireEvent.dragLeave(dropzone());
    expect(dropzone()).not.toHaveClass('border-brand-500');
  });

  it('applies only the four parsed fields, then closes', async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ImportDialog open onClose={onClose} onApply={onApply} />);

    await user.upload(fileInput(), pdf());
    await user.click(await screen.findByRole('button', { name: /Use this/ }));

    expect(onApply).toHaveBeenCalledWith({
      headline: 'Data Analyst at Acme · SQL & Python',
      about: 'I turn messy retail data into decisions.',
      experience: [
        {
          id: 'pdf-1',
          title: 'Data Analyst',
          organisation: 'Acme',
          description: 'Built dashboards.',
        },
      ],
      skills: ['SQL', 'Python'],
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('warns that applying replaces the form, in the button itself', async () => {
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);
    await user.upload(fileInput(), pdf());

    expect(
      await screen.findByRole('button', { name: 'Use this — replaces what is in the form' })
    ).toBeInTheDocument();
  });

  it('goes back to the dropzone when a different file is wanted', async () => {
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);
    await user.upload(fileInput(), pdf());

    await user.click(await screen.findByRole('button', { name: 'Choose a different file' }));

    expect(screen.getByText(dropzoneText)).toBeInTheDocument();
    expect(screen.queryByText('Here is what we read')).not.toBeInTheDocument();
  });

  it('flags the sections the parser could not fill', async () => {
    importLinkedInPdf.mockResolvedValue(parsed({ about: '', skills: [] }));
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findAllByText('nothing found')).toHaveLength(2);
    expect(screen.getAllByText('You will need to fill this in yourself.')).toHaveLength(2);
  });

  it('surfaces the parser’s warnings rather than hiding them', async () => {
    importLinkedInPdf.mockResolvedValue(
      parsed({ warnings: ['We could not find your headline — check the top of the form.'] })
    );
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findByText('Check these')).toBeInTheDocument();
    expect(
      screen.getByText('We could not find your headline — check the top of the form.')
    ).toBeInTheDocument();
  });

  it('truncates a long About in the preview, so the dialog stays readable', async () => {
    importLinkedInPdf.mockResolvedValue(parsed({ about: 'y'.repeat(400) }));
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findByText(`${'y'.repeat(180)}…`)).toBeInTheDocument();
  });

  it('rejects a file that is not a PDF, without calling the parser', async () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    drop(new File(['CV'], 'resume.docx', { type: 'application/msword' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That is not a PDF. Use More → Save to PDF on your LinkedIn profile.'
    );
    expect(importLinkedInPdf).not.toHaveBeenCalled();
  });

  it('accepts a PDF by extension when the browser reports no MIME type', async () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    drop(pdf('Profile.PDF', ''));

    await waitFor(() => expect(importLinkedInPdf).toHaveBeenCalled());
  });

  it('ignores a drop with no file in it', () => {
    renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    fireEvent.drop(dropzone(), { dataTransfer: { files: [] } });

    expect(importLinkedInPdf).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reports a parse failure in the parser’s own words', async () => {
    importLinkedInPdf.mockRejectedValue(new Error('That file is larger than 10 MB.'));
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findByRole('alert')).toHaveTextContent('That file is larger than 10 MB.');
  });

  it('falls back to a plain message when the failure is not an Error', async () => {
    importLinkedInPdf.mockRejectedValue('boom');
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong reading that PDF.'
    );
  });

  it('leaves the dropzone available after a failure, so a retry is one click', async () => {
    importLinkedInPdf.mockRejectedValueOnce(new Error('Nope'));
    const { user } = renderWithProviders(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    await user.upload(fileInput(), pdf());
    await screen.findByRole('alert');

    importLinkedInPdf.mockResolvedValue(parsed());
    await user.upload(fileInput(), pdf('again.pdf'));

    expect(await screen.findByText('Here is what we read')).toBeInTheDocument();
  });

  it('closes on the close button', async () => {
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ImportDialog open onClose={onClose} onApply={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('resets to the dropzone when reopened, rather than showing the last import', async () => {
    const { user, rerender } = renderWithProviders(
      <ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />
    );
    await user.upload(fileInput(), pdf());
    await screen.findByText('Here is what we read');

    rerender(<ImportDialog open={false} onClose={vi.fn()} onApply={vi.fn()} />);
    rerender(<ImportDialog open onClose={vi.fn()} onApply={vi.fn()} />);

    expect(screen.queryByText('Here is what we read')).not.toBeInTheDocument();
    expect(screen.getByText(dropzoneText)).toBeInTheDocument();
  });
});
