import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze';
import type { AudienceMode, ProfileInput } from '../../src/core/types';
import { FIXED_NOW, MID_JOB_SEEKER, STRONG_PROFESSIONAL, WEAK_STUDENT } from '../fixtures/profiles';

/**
 * Golden reports.
 *
 * These snapshots are the regression net for the whole engine: any change to a
 * rule, a weight, or a limit shows up here as a diff. That is the point — when
 * one of these fails, read the diff and decide whether the change was intended,
 * then update with `npx vitest -u`. Do not update reflexively.
 *
 * Only the scored shape is snapshotted, not the prose. Wording gets edited often
 * and a snapshot over it would be noise; the ids, scores, and severities are the
 * part that must not drift silently.
 */

interface Summary {
  overall: number;
  grade: string;
  sections: { section: string; score: number | null; weightPercent: number; findings: string[] }[];
  topFixes: string[];
  keywordCoveragePercent: number;
  findingCountBySeverity: Record<string, number>;
}

function summarise(input: ProfileInput, mode: AudienceMode): Summary {
  const report = analyze(input, mode, { now: FIXED_NOW });

  const findingCountBySeverity: Record<string, number> = { critical: 0, important: 0, polish: 0 };
  for (const finding of report.findings) {
    findingCountBySeverity[finding.severity] = (findingCountBySeverity[finding.severity] ?? 0) + 1;
  }

  return {
    overall: report.overall,
    grade: report.grade,
    sections: report.sections.map((section) => ({
      section: section.section,
      score: section.score,
      weightPercent: Math.round(section.weight * 100),
      findings: section.findings.map((finding) => finding.id),
    })),
    topFixes: report.topFixes.map((finding) => finding.id),
    keywordCoveragePercent: Math.round(report.keywords.coverage * 100),
    findingCountBySeverity,
  };
}

describe('golden reports', () => {
  it('weak student profile', () => {
    expect(summarise(WEAK_STUDENT, 'student')).toMatchSnapshot();
  });

  it('mid-strength job seeker profile', () => {
    expect(summarise(MID_JOB_SEEKER, 'jobSeeker')).toMatchSnapshot();
  });

  it('strong professional profile', () => {
    expect(summarise(STRONG_PROFESSIONAL, 'professional')).toMatchSnapshot();
  });

  it('the same profile read as each audience', () => {
    // Proves the reweighting is visible in the output, not just in the config.
    expect({
      student: summarise(MID_JOB_SEEKER, 'student').overall,
      jobSeeker: summarise(MID_JOB_SEEKER, 'jobSeeker').overall,
      professional: summarise(MID_JOB_SEEKER, 'professional').overall,
      recruiter: summarise(MID_JOB_SEEKER, 'recruiter').overall,
    }).toMatchSnapshot();
  });
});
