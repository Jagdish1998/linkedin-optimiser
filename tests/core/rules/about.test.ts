import { profile, withAbout } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

/** About-section rules. */

/** ~480 characters: past the minimum, quantified, first person, with a CTA. */
const GOOD = [
  'I turn messy retail data into decisions people actually make.',
  '',
  'Over the last 2 years I built reporting for a 40-store chain and cut the weekly close from 3 days to 4 hours. Before that I cleaned and documented 18 months of transaction data nobody had been able to use.',
  '',
  'The tools I reach for: SQL, Power BI, Excel, and Python for the awkward jobs.',
  '',
  'Open to analytics roles in Bengaluru — reach out at hello@example.com.',
].join('\n');

/** Long enough to trip the wall-of-text threshold, deliberately unbroken. */
const UNBROKEN = `I analyse retail data and report on it. ${'The work covers dashboards, data quality, and the weekly reporting cycle for 40 stores. '.repeat(
  9
)}`;

export const aboutCases: readonly RuleCase[] = [
  /* ------------------------------ missing -------------------------------- */
  {
    rule: 'about.missing',
    name: 'empty About',
    profile: withAbout(''),
    expect: 'trigger',
    finding: 'about.missing',
  },
  { rule: 'about.missing', name: 'a real About', profile: withAbout(GOOD), expect: 'pass' },

  /* ------------------------------- length -------------------------------- */
  {
    rule: 'about.length',
    name: 'empty defers to about.missing',
    profile: withAbout(''),
    expect: 'skip',
  },
  {
    rule: 'about.length',
    name: 'over the 2600-character hard limit',
    profile: withAbout('I build data pipelines that people rely on every day. '.repeat(60)),
    expect: 'trigger',
    finding: 'about.too-long',
  },
  {
    rule: 'about.length',
    name: 'under 400 characters',
    profile: withAbout('I build things with 3 tools.'),
    expect: 'trigger',
    finding: 'about.too-short',
  },
  { rule: 'about.length', name: 'within range', profile: withAbout(GOOD), expect: 'pass' },

  /* -------------------------------- hook --------------------------------- */
  { rule: 'about.hook', name: 'empty', profile: withAbout(''), expect: 'skip' },
  {
    rule: 'about.hook',
    name: 'opens by announcing that this is a profile',
    profile: withAbout(
      'Welcome to my profile! My name is Priya and I am a passionate, hard-working student currently pursuing a degree in computer science at a well regarded university.'
    ),
    expect: 'trigger',
    finding: 'about.weak-hook',
  },
  {
    rule: 'about.hook',
    name: 'opens with a specific claim',
    profile: withAbout(GOOD),
    expect: 'pass',
  },

  /* ----------------------------- no-metrics ------------------------------ */
  {
    rule: 'about.no-metrics',
    name: 'not a single number anywhere',
    profile: withAbout(
      'I analyse retail data and help teams understand what it is telling them. I care about clarity over cleverness, and I like the parts of the job other people avoid.'
    ),
    expect: 'trigger',
    finding: 'about.no-metrics',
  },
  { rule: 'about.no-metrics', name: 'quantified', profile: withAbout(GOOD), expect: 'pass' },
  { rule: 'about.no-metrics', name: 'empty', profile: withAbout(''), expect: 'skip' },

  /* -------------------------------- voice -------------------------------- */
  {
    rule: 'about.voice',
    name: 'written as a press release',
    profile: withAbout(
      'Priya is a data analyst based in Bengaluru. She has 4 years of experience across retail and logistics, and her career has focused on turning reporting from a chore into a habit.'
    ),
    expect: 'trigger',
    finding: 'about.third-person',
  },
  { rule: 'about.voice', name: 'first person', profile: withAbout(GOOD), expect: 'pass' },
  { rule: 'about.voice', name: 'empty', profile: withAbout(''), expect: 'skip' },

  /* ---------------------------- wall-of-text ----------------------------- */
  { rule: 'about.wall-of-text', name: 'empty', profile: withAbout(''), expect: 'skip' },
  {
    rule: 'about.wall-of-text',
    name: 'long with no paragraph breaks',
    profile: withAbout(UNBROKEN),
    expect: 'trigger',
    finding: 'about.wall-of-text',
  },
  {
    rule: 'about.wall-of-text',
    name: 'long but broken into paragraphs',
    profile: withAbout(
      `${UNBROKEN}\n\nAnd a second paragraph, which is all this rule is asking for.`
    ),
    expect: 'pass',
  },
  {
    rule: 'about.wall-of-text',
    name: 'short enough not to matter',
    profile: withAbout('Short and to the point, with 1 number.'),
    expect: 'pass',
  },

  /* -------------------------------- no-cta ------------------------------- */
  {
    rule: 'about.no-cta',
    name: 'ends without a next step',
    profile: withAbout(
      'I analyse retail data for a 40-store chain and cut the weekly close from 3 days to 4 hours. Most of my time goes on SQL and Power BI, and the rest on explaining what the numbers mean.'
    ),
    expect: 'trigger',
    finding: 'about.no-cta',
  },
  {
    rule: 'about.no-cta',
    name: 'ends with an invitation and an address',
    profile: withAbout(GOOD),
    expect: 'pass',
  },
  { rule: 'about.no-cta', name: 'empty', profile: withAbout(''), expect: 'skip' },

  /* --------------------------- keyword-coverage -------------------------- */
  {
    rule: 'about.keyword-coverage',
    name: 'no target role selected, so nothing to measure',
    profile: withAbout(GOOD),
    expect: 'skip',
  },
  {
    rule: 'about.keyword-coverage',
    name: 'target role set but About empty',
    profile: profile({ targetRole: 'software-engineering' }),
    expect: 'skip',
  },
  {
    rule: 'about.keyword-coverage',
    name: 'target role set, profile never uses its vocabulary',
    profile: profile({
      targetRole: 'software-engineering',
      about:
        'I enjoy solving problems and working with people who care about the details. I have shipped 3 side projects.',
      skills: ['Teamwork', 'MS Office'],
    }),
    expect: 'trigger',
    finding: 'about.keyword-coverage',
  },
  {
    rule: 'about.keyword-coverage',
    name: 'target role vocabulary well covered',
    profile: profile({
      targetRole: 'software-engineering',
      about:
        "I write software for a living. Most weeks that means API work, testing, and reviewing other people's code before it ships. I have shipped 3 services this year.",
      skills: ['git', 'debug', 'deploy'],
    }),
    expect: 'pass',
  },
];

runCases('rules/about', aboutCases);
