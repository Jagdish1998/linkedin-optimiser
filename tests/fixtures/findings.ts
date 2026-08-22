import type { Finding, SectionReport } from '../../src/core/types';

/**
 * Hand-built findings and section reports.
 *
 * The engine's own output is used wherever a test cares about *which* findings
 * appear (see `tests/core/`). These exist for the presentation tests, where the
 * point is how a finding is rendered — so the copy is short, and every optional
 * field has a fixture with it and one without.
 */
export function finding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: 'headline.too-short',
    section: 'headline',
    severity: 'critical',
    title: 'Your headline is too short to say anything',
    why: 'The headline follows you into every search result, so a bare job title wastes the one line recruiters always see.',
    fix: 'Add what you do and who for, e.g. “Data Analyst · SQL & Python · Retail forecasting”.',
    ...overrides,
  };
}

export function sectionReport(overrides: Partial<SectionReport> = {}): SectionReport {
  return {
    section: 'headline',
    label: 'Headline',
    score: 62,
    weight: 0.25,
    findings: [finding()],
    ...overrides,
  };
}
