import { COMPLETE_CHECKLIST, withChecklist } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

/**
 * Profile-basics rules.
 *
 * These are all yes/no, so each rule needs exactly two cases. The two
 * mode-gated rules are tested here with `evaluate` called directly; the gating
 * itself (that `openToWork` never fires for a `professional`) is asserted in
 * `tests/core/analyze.test.ts`, since that is the layer that enforces it.
 */

const COMPLETE = withChecklist(COMPLETE_CHECKLIST);

export const completenessCases: readonly RuleCase[] = [
  {
    rule: 'completeness.photo',
    name: 'no photo',
    profile: withChecklist(),
    expect: 'trigger',
    finding: 'completeness.no-photo',
  },
  { rule: 'completeness.photo', name: 'photo set', profile: COMPLETE, expect: 'pass' },

  {
    rule: 'completeness.banner',
    name: 'default banner',
    profile: withChecklist(),
    expect: 'trigger',
    finding: 'completeness.no-banner',
  },
  { rule: 'completeness.banner', name: 'custom banner', profile: COMPLETE, expect: 'pass' },

  {
    rule: 'completeness.custom-url',
    name: 'default URL',
    profile: withChecklist(),
    expect: 'trigger',
    finding: 'completeness.no-custom-url',
  },
  { rule: 'completeness.custom-url', name: 'vanity URL set', profile: COMPLETE, expect: 'pass' },

  {
    rule: 'completeness.location',
    name: 'location unset',
    profile: withChecklist(),
    expect: 'trigger',
    finding: 'completeness.no-location',
  },
  { rule: 'completeness.location', name: 'location set', profile: COMPLETE, expect: 'pass' },

  {
    rule: 'completeness.featured',
    name: 'nothing featured',
    profile: withChecklist(),
    expect: 'trigger',
    finding: 'completeness.no-featured',
  },
  {
    rule: 'completeness.featured',
    name: 'featured items added',
    profile: COMPLETE,
    expect: 'pass',
  },

  {
    rule: 'completeness.recommendations',
    name: 'none',
    profile: withChecklist({ recommendationCount: 0 }),
    expect: 'trigger',
    finding: 'completeness.few-recommendations',
  },
  {
    rule: 'completeness.recommendations',
    name: 'one is still short of the target',
    profile: withChecklist({ recommendationCount: 1 }),
    expect: 'trigger',
  },
  {
    rule: 'completeness.recommendations',
    name: 'a negative count cannot crash or score above zero',
    profile: withChecklist({ recommendationCount: -3 }),
    expect: 'trigger',
    maxScore: 0,
  },
  { rule: 'completeness.recommendations', name: 'two or more', profile: COMPLETE, expect: 'pass' },

  {
    rule: 'completeness.open-to-work',
    name: 'job hunting but not signalling it',
    profile: withChecklist(),
    mode: 'jobSeeker',
    expect: 'trigger',
    finding: 'completeness.not-open-to-work',
  },
  {
    rule: 'completeness.open-to-work',
    name: 'signal on',
    profile: COMPLETE,
    mode: 'jobSeeker',
    expect: 'pass',
  },

  {
    rule: 'completeness.hiring',
    name: 'recruiter with no hiring signal',
    profile: withChecklist(),
    mode: 'recruiter',
    expect: 'trigger',
    finding: 'completeness.not-hiring-badge',
  },
  {
    rule: 'completeness.hiring',
    name: 'hiring signal on',
    profile: COMPLETE,
    mode: 'recruiter',
    expect: 'pass',
  },
];

runCases('rules/completeness', completenessCases);
