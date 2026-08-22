/**
 * Captured LinkedIn PDF text.
 *
 * `parseLinkedInPdfText` is pure — text in, fields out — so the fragile half of
 * the importer is testable against a fixture like this one without pdf.js, a
 * browser, or a binary file in the repo. The layout below mirrors a real
 * **More → Save to PDF** export: the left sidebar (Contact, Top Skills,
 * Languages, Certifications) comes out of the content stream first, then the name
 * and headline, then the main column.
 *
 * If LinkedIn changes the export, this fixture is what should change first — and
 * the resulting test failures are the specification of what the parser has to
 * relearn.
 */

/** A complete, well-formed export. The happy path for every parser test. */
export const LINKEDIN_PDF_TEXT = `   Contact
www.linkedin.com/in/priya-sharma-example
(LinkedIn)
priya.sharma@example.com

Top Skills
Python
SQL
Data Visualisation
Python

Languages
English (Native or Bilingual)
Hindi

Certifications
Google Data Analytics Certificate

Priya Sharma
Data Analyst Intern at Acme Analytics · SQL & Python
Bengaluru, Karnataka, India

Summary
I help teams find the story in their data.

Rebuilt our weekly reporting last year and cut the turnaround from three days to four hours.

Experience
Acme Analytics
Data Analyst Intern
June 2024 - Present (8 months)
Bengaluru, Karnataka, India
Rebuilt the weekly sales report in SQL, cutting turnaround from 3 days to 4 hours
Automated data quality checks across 12 pipelines, catching 40+ issues before release

Page 1 of 2

Campus Data Club
Volunteer Analyst
Jan 2023 - May 2024 (1 year 5 months)
Ran weekly workshops on spreadsheet modelling for thirty-odd first-year students

Education
University of Example
BSc Statistics
`;

/**
 * The same person, exported before they wrote an About section, added skills, or
 * had anything LinkedIn recognised as a dated role. Every warning path at once.
 */
export const SPARSE_PDF_TEXT = `Contact
www.linkedin.com/in/priya-sharma-example

Priya Sharma
Data Analyst Intern at Acme Analytics
Bengaluru, Karnataka, India

Experience
Acme Analytics
Data Analyst Intern
Helped out with reporting

Education
University of Example
`;

/**
 * Builds a minimal export around one Experience block, for cases where the rest
 * of the document is noise. Keeps the name/headline/location preamble, because
 * that is what anchors headline detection.
 */
export function pdfWithExperience(lines: readonly string[]): string {
  return [
    'Contact',
    'www.linkedin.com/in/priya-sharma-example',
    '',
    'Priya Sharma',
    'Data Analyst Intern at Acme Analytics',
    'Bengaluru, Karnataka, India',
    '',
    'Summary',
    'Short summary.',
    '',
    'Experience',
    ...lines,
    '',
    'Education',
    'University of Example',
  ].join('\n');
}
