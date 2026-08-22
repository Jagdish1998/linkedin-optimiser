import { describe, expect, it } from 'vitest';
import { analyzeKeywords } from '../../src/core/keywords';
import { RULES } from '../../src/core/rules';
import type { AudienceMode, ProfileInput, RuleOutcome } from '../../src/core/types';

/**
 * Test harness for individual rules.
 *
 * Rules are tested in isolation rather than through `analyze()`, so a failure
 * points at one rule instead of at the whole report. Each rule module exports a
 * table of cases and calls `runCases`; `rules/coverage.test.ts` then checks that
 * every registered rule appears in some table with both a triggering and a
 * non-triggering case. That last check is what stops a new rule from landing
 * untested.
 */

export type Expectation =
  /** The rule fired and produced at least one finding. */
  | 'trigger'
  /** The rule ran and found nothing wrong. */
  | 'pass'
  /** The rule declined to judge, so it is excluded from scoring. */
  | 'skip';

export interface RuleCase {
  /** Registered rule id, e.g. `headline.length`. */
  rule: string;
  /** Reads as the `it(...)` name — describe the input, not the assertion. */
  name: string;
  profile: ProfileInput;
  expect: Expectation;
  mode?: AudienceMode;
  /** Optional exact finding id, e.g. `headline.too-short`. */
  finding?: string;
  /** Optional upper bound on the score, for cases where partial credit matters. */
  maxScore?: number;
}

export function runRule(
  id: string,
  profile: ProfileInput,
  mode: AudienceMode = 'jobSeeker'
): RuleOutcome {
  const rule = RULES.find((candidate) => candidate.id === id);
  if (!rule) throw new Error(`No rule registered with id "${id}"`);
  return rule.evaluate({ profile, mode, keywords: analyzeKeywords(profile) });
}

export function findingIds(outcome: RuleOutcome): string[] {
  return (outcome.findings ?? []).map((finding) => finding.id);
}

/** Turns a case table into a `describe` block. */
export function runCases(section: string, cases: readonly RuleCase[]): void {
  describe(section, () => {
    for (const testCase of cases) {
      it(`${testCase.rule}: ${testCase.name}`, () => {
        const outcome = runRule(testCase.rule, testCase.profile, testCase.mode);

        if (testCase.expect === 'skip') {
          expect(outcome.skipped, 'expected the rule to skip').toBe(true);
          expect(outcome.findings ?? []).toHaveLength(0);
          return;
        }

        expect(outcome.skipped, 'expected the rule to be scored').not.toBe(true);

        if (testCase.expect === 'pass') {
          expect(findingIds(outcome), 'expected no findings').toEqual([]);
          expect(outcome.score).toBe(1);
          return;
        }

        expect(findingIds(outcome).length, 'expected at least one finding').toBeGreaterThan(0);
        expect(outcome.score).toBeLessThan(1);
        if (testCase.finding) expect(findingIds(outcome)).toContain(testCase.finding);
        if (testCase.maxScore !== undefined) {
          expect(outcome.score).toBeLessThanOrEqual(testCase.maxScore);
        }

        // Every finding must be actionable. This is a product invariant, not a
        // style preference: a finding without a fix is a complaint.
        for (const finding of outcome.findings ?? []) {
          expect(finding.why.length, `${finding.id} needs a why`).toBeGreaterThan(20);
          expect(finding.fix.length, `${finding.id} needs a fix`).toBeGreaterThan(20);
        }
      });
    }
  });
}
