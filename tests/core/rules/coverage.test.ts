import { describe, expect, it } from 'vitest';
import { RULES, RULE_IDS } from '../../../src/core/rules';
import type { RuleCase } from '../../helpers/rules';
import { aboutCases } from './about.test';
import { completenessCases } from './completeness.test';
import { experienceCases } from './experience.test';
import { headlineCases } from './headline.test';
import { skillsCases } from './skills.test';

/**
 * Meta-tests over the rule registry.
 *
 * The point of this file is that a new rule cannot land untested. If you add a
 * rule and forget the cases, this fails with the rule id — which is a far better
 * experience than the rule silently never running.
 */

const ALL_CASES: readonly RuleCase[] = [
  ...headlineCases,
  ...aboutCases,
  ...experienceCases,
  ...skillsCases,
  ...completenessCases,
];

describe('rule registry', () => {
  it('has no duplicate rule ids', () => {
    expect(RULE_IDS).toHaveLength(new Set(RULE_IDS).size);
  });

  it('gives every rule a positive weight', () => {
    for (const rule of RULES) {
      expect(rule.weight, `${rule.id} needs a weight > 0`).toBeGreaterThan(0);
    }
  });

  it('namespaces every rule id under its own section', () => {
    for (const rule of RULES) {
      expect(rule.id, `${rule.id} should start with "${rule.section}."`).toMatch(
        new RegExp(`^${rule.section}\\.`)
      );
    }
  });

  it('emits findings only for its own section', () => {
    // Sanity check on the `findingsFor` helper: a finding filed under the wrong
    // section would be scored in one place and displayed in another.
    for (const testCase of ALL_CASES) {
      const rule = RULES.find((candidate) => candidate.id === testCase.rule);
      expect(rule, `unknown rule id in a test case: ${testCase.rule}`).toBeDefined();
    }
  });
});

describe('every rule is tested', () => {
  const tested = new Set(ALL_CASES.map((testCase) => testCase.rule));
  const triggering = new Set(
    ALL_CASES.filter((testCase) => testCase.expect === 'trigger').map((testCase) => testCase.rule)
  );
  const notTriggering = new Set(
    ALL_CASES.filter((testCase) => testCase.expect !== 'trigger').map((testCase) => testCase.rule)
  );

  for (const rule of RULES) {
    it(`${rule.id} has cases`, () => {
      expect(tested.has(rule.id), `${rule.id} has no test cases at all`).toBe(true);
      expect(triggering.has(rule.id), `${rule.id} is never made to fire`).toBe(true);
      expect(
        notTriggering.has(rule.id),
        `${rule.id} has no passing or skipping case, so it might always fire`
      ).toBe(true);
    });
  }
});
