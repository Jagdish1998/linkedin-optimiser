import { withHeadline } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

/**
 * Headline rules. Every rule gets at least one input that trips it and one that
 * does not — see `coverage.test.ts`, which enforces that.
 */

const GOOD = 'Backend Engineer | Go & PostgreSQL | Cut checkout latency 60%';

export const headlineCases: readonly RuleCase[] = [
  /* ------------------------------ missing -------------------------------- */
  {
    rule: 'headline.missing',
    name: 'empty headline',
    profile: withHeadline(''),
    expect: 'trigger',
    finding: 'headline.missing',
  },
  {
    rule: 'headline.missing',
    name: 'whitespace only counts as empty',
    profile: withHeadline('   \n  '),
    expect: 'trigger',
  },
  {
    rule: 'headline.missing',
    name: 'a real headline',
    profile: withHeadline(GOOD),
    expect: 'pass',
  },

  /* ------------------------------- length -------------------------------- */
  {
    rule: 'headline.length',
    name: 'empty defers to headline.missing',
    profile: withHeadline(''),
    expect: 'skip',
  },
  {
    rule: 'headline.length',
    name: 'over the 220-character hard limit',
    profile: withHeadline(
      `Backend Engineer ${'building resilient distributed systems '.repeat(6)}`
    ),
    expect: 'trigger',
    finding: 'headline.too-long',
  },
  {
    rule: 'headline.length',
    name: 'under 40 characters',
    profile: withHeadline('Developer'),
    expect: 'trigger',
    finding: 'headline.too-short',
  },
  {
    rule: 'headline.length',
    name: 'comfortably within range',
    profile: withHeadline(GOOD),
    expect: 'pass',
  },

  /* ---------------------------- front-loaded ----------------------------- */
  { rule: 'headline.front-loaded', name: 'empty', profile: withHeadline(''), expect: 'skip' },
  {
    rule: 'headline.front-loaded',
    name: 'short enough not to truncate',
    profile: withHeadline(GOOD),
    expect: 'pass',
  },
  {
    rule: 'headline.front-loaded',
    name: 'long, and the visible window is half a phrase',
    profile: withHeadline(
      'Extraordinarily accomplished internationally recognised technologist delivering transformational organisational outcomes worldwide'
    ),
    expect: 'trigger',
    finding: 'headline.not-front-loaded',
  },
  {
    rule: 'headline.front-loaded',
    name: 'long but separated, so the first idea survives',
    profile: withHeadline(
      'Backend Engineer | Go, PostgreSQL & Kafka | Cut checkout latency 60% for 4M users | Speaker and mentor'
    ),
    expect: 'pass',
  },

  /* ------------------------------ buzzwords ------------------------------ */
  {
    rule: 'headline.buzzwords',
    name: 'buzzword soup',
    profile: withHeadline('Passionate hard-working code ninja and self-starter'),
    expect: 'trigger',
    finding: 'headline.buzzwords',
  },
  { rule: 'headline.buzzwords', name: 'no buzzwords', profile: withHeadline(GOOD), expect: 'pass' },
  { rule: 'headline.buzzwords', name: 'empty', profile: withHeadline(''), expect: 'skip' },

  /* ---------------------------- default-only ----------------------------- */
  {
    rule: 'headline.default-only',
    name: "LinkedIn's own student default",
    profile: withHeadline('Student at Delhi University'),
    mode: 'student',
    expect: 'trigger',
    finding: 'headline.default-only',
  },
  {
    rule: 'headline.default-only',
    name: 'a student headline that says something',
    profile: withHeadline(
      'CS Student | Building full-stack apps in React & Node | Seeking SDE internships'
    ),
    mode: 'student',
    expect: 'pass',
  },
  {
    rule: 'headline.default-only',
    name: 'empty',
    profile: withHeadline(''),
    mode: 'student',
    expect: 'skip',
  },

  /* ---------------------------- specificity ------------------------------ */
  {
    rule: 'headline.specificity',
    name: 'a bare job title',
    profile: withHeadline('Software Engineer'),
    expect: 'trigger',
    finding: 'headline.no-specialisation',
  },
  {
    rule: 'headline.specificity',
    name: 'separated into parts',
    profile: withHeadline(GOOD),
    expect: 'pass',
  },
  {
    rule: 'headline.specificity',
    name: 'no separator but names an outcome',
    profile: withHeadline('Software Engineer building payment systems for small merchants'),
    expect: 'pass',
  },
  { rule: 'headline.specificity', name: 'empty', profile: withHeadline(''), expect: 'skip' },

  /* ----------------------------- formatting ------------------------------ */
  {
    rule: 'headline.formatting',
    name: 'all capitals',
    profile: withHeadline('BACKEND ENGINEER AT ACME CORPORATION'),
    expect: 'trigger',
    finding: 'headline.formatting',
  },
  {
    rule: 'headline.formatting',
    name: 'emoji spam',
    profile: withHeadline('Backend Engineer 🚀🔥💡✨ Go & PostgreSQL'),
    expect: 'trigger',
    finding: 'headline.formatting',
  },
  {
    rule: 'headline.formatting',
    name: 'sentence case, no emoji',
    profile: withHeadline(GOOD),
    expect: 'pass',
  },
  { rule: 'headline.formatting', name: 'empty', profile: withHeadline(''), expect: 'skip' },
];

runCases('rules/headline', headlineCases);
