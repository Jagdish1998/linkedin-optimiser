import { withSkills } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

/** Skills rules. */

const FIFTEEN = [
  'git',
  'api',
  'testing',
  'code',
  'software',
  'debug',
  'deploy',
  'algorithms',
  'data structures',
  'review',
  'Go',
  'PostgreSQL',
  'Kafka',
  'Kubernetes',
  'observability',
];

const IRRELEVANT = ['MS Office', 'Teamwork', 'Communication', 'Time management', 'Punctuality'];

export const skillsCases: readonly RuleCase[] = [
  /* ------------------------------ too-few -------------------------------- */
  {
    rule: 'skills.too-few',
    name: 'no skills at all',
    profile: withSkills([]),
    expect: 'trigger',
    finding: 'skills.none',
  },
  {
    rule: 'skills.too-few',
    name: 'three skills',
    profile: withSkills(['git', 'api', 'code']),
    expect: 'trigger',
    finding: 'skills.too-few',
  },
  {
    rule: 'skills.too-few',
    name: 'five skills clears the floor',
    profile: withSkills(IRRELEVANT),
    expect: 'pass',
  },

  /* -------------------------------- thin --------------------------------- */
  {
    rule: 'skills.thin',
    name: 'below the floor, so too-few owns it',
    profile: withSkills(['git', 'api']),
    expect: 'skip',
  },
  {
    rule: 'skills.thin',
    name: 'seven skills',
    profile: withSkills(FIFTEEN.slice(0, 7)),
    expect: 'trigger',
    finding: 'skills.thin',
  },
  { rule: 'skills.thin', name: 'fifteen skills', profile: withSkills(FIFTEEN), expect: 'pass' },

  /* ----------------------------- over-limit ------------------------------ */
  { rule: 'skills.over-limit', name: 'no skills', profile: withSkills([]), expect: 'skip' },
  {
    rule: 'skills.over-limit',
    name: 'past the 50-skill cap',
    profile: withSkills(Array.from({ length: 55 }, (_, i) => `Skill ${i + 1}`)),
    expect: 'trigger',
    finding: 'skills.over-limit',
  },
  {
    rule: 'skills.over-limit',
    name: 'well under the cap',
    profile: withSkills(FIFTEEN),
    expect: 'pass',
  },

  /* ------------------------------ duplicates ----------------------------- */
  { rule: 'skills.duplicates', name: 'no skills', profile: withSkills([]), expect: 'skip' },
  {
    rule: 'skills.duplicates',
    name: 'same skill spelled three ways',
    profile: withSkills(['Node.js', 'nodejs', 'node JS', 'React', 'Go']),
    expect: 'trigger',
    finding: 'skills.duplicates',
  },
  { rule: 'skills.duplicates', name: 'all distinct', profile: withSkills(FIFTEEN), expect: 'pass' },

  /* ---------------------------- top-alignment ---------------------------- */
  { rule: 'skills.top-alignment', name: 'no skills', profile: withSkills([]), expect: 'skip' },
  {
    rule: 'skills.top-alignment',
    name: 'no target role to align to',
    profile: withSkills(IRRELEVANT),
    expect: 'skip',
  },
  {
    rule: 'skills.top-alignment',
    name: 'top three point away from the target role',
    profile: withSkills(IRRELEVANT, 'software-engineering'),
    expect: 'trigger',
    finding: 'skills.top-alignment',
  },
  {
    rule: 'skills.top-alignment',
    name: 'top three are role-relevant',
    profile: withSkills(FIFTEEN, 'software-engineering'),
    expect: 'pass',
  },

  /* ------------------------------ role-gaps ------------------------------ */
  {
    rule: 'skills.role-gaps',
    name: 'no target role',
    profile: withSkills(FIFTEEN),
    expect: 'skip',
  },
  {
    rule: 'skills.role-gaps',
    name: 'no skills to check',
    profile: withSkills([], 'software-engineering'),
    expect: 'skip',
  },
  {
    rule: 'skills.role-gaps',
    name: 'list misses the role vocabulary entirely',
    profile: withSkills(IRRELEVANT, 'software-engineering'),
    expect: 'trigger',
    finding: 'skills.role-gaps',
  },
  {
    rule: 'skills.role-gaps',
    name: 'list covers the role vocabulary',
    profile: withSkills(FIFTEEN, 'software-engineering'),
    expect: 'pass',
  },
];

runCases('rules/skills', skillsCases);
