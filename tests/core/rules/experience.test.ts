import { entry, profile, withExperience } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

/** Experience rules. Most of these judge derived bullets, not whole entries. */

const STRONG = entry({
  description: [
    'Built 12 Power BI dashboards used weekly by 40 regional managers.',
    'Cut the weekly sales report from 3 days to 4 hours by automating the extract.',
    'Mentored 2 interns, both of whom shipped to production.',
  ].join('\n'),
});

const NO_NUMBERS = entry({
  description: [
    'Built dashboards for the regional managers.',
    'Automated the weekly sales report.',
  ].join('\n'),
});

export const experienceCases: readonly RuleCase[] = [
  /* ------------------------------ missing -------------------------------- */
  {
    rule: 'experience.missing',
    name: 'no entries at all',
    profile: withExperience([]),
    expect: 'trigger',
    finding: 'experience.missing',
  },
  {
    rule: 'experience.missing',
    name: 'entries that are entirely blank do not count',
    profile: withExperience([entry({ title: '', organisation: '', description: '' })]),
    expect: 'trigger',
  },
  {
    rule: 'experience.missing',
    name: 'one real entry',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* -------------------------- incomplete-entry --------------------------- */
  {
    rule: 'experience.incomplete-entry',
    name: 'no entries',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.incomplete-entry',
    name: 'missing the organisation',
    profile: withExperience([entry({ organisation: '' })]),
    expect: 'trigger',
    finding: 'experience.incomplete-entry',
  },
  {
    rule: 'experience.incomplete-entry',
    name: 'title and organisation both set',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* --------------------------- no-description ---------------------------- */
  {
    rule: 'experience.no-description',
    name: 'no entries',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.no-description',
    name: 'a titled role with nothing written about it',
    profile: withExperience([entry({ description: '' })]),
    expect: 'trigger',
    finding: 'experience.no-description',
  },
  {
    rule: 'experience.no-description',
    name: 'described',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- thin-recent ------------------------------ */
  {
    rule: 'experience.thin-recent',
    name: 'no entries',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.thin-recent',
    name: 'empty description defers to experience.no-description',
    profile: withExperience([entry({ description: '' })]),
    expect: 'skip',
  },
  {
    rule: 'experience.thin-recent',
    name: 'most recent role has a single bullet',
    profile: withExperience([entry({ description: 'Built 3 dashboards.' }), STRONG]),
    expect: 'trigger',
    finding: 'experience.thin-recent-role',
  },
  {
    rule: 'experience.thin-recent',
    name: 'three bullets on the recent role',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- weak-openers ----------------------------- */
  {
    rule: 'experience.weak-openers',
    name: 'no bullets',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.weak-openers',
    name: 'duty language',
    profile: withExperience([
      entry({
        description: ['Responsible for the weekly report.', 'Helped with data cleaning.'].join(
          '\n'
        ),
      }),
    ]),
    expect: 'trigger',
    finding: 'experience.weak-openers',
  },
  {
    rule: 'experience.weak-openers',
    name: 'outcome language',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- action-verbs ----------------------------- */
  {
    rule: 'experience.action-verbs',
    name: 'no bullets',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.action-verbs',
    name: 'no bullet opens with a verb',
    profile: withExperience([
      entry({
        description: [
          'Weekly reporting for the regional managers, covering 40 stores.',
          'Data quality work alongside the engineering team.',
        ].join('\n'),
      }),
    ]),
    expect: 'trigger',
    finding: 'experience.no-action-verbs',
  },
  {
    rule: 'experience.action-verbs',
    name: 'every bullet opens with a verb',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- quantification --------------------------- */
  {
    rule: 'experience.quantification',
    name: 'no bullets',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.quantification',
    name: 'nothing quantified',
    profile: withExperience([NO_NUMBERS]),
    expect: 'trigger',
    finding: 'experience.no-quantification',
  },
  {
    rule: 'experience.quantification',
    name: 'every bullet carries a figure',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- bullet-length ---------------------------- */
  {
    rule: 'experience.bullet-length',
    name: 'no bullets',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.bullet-length',
    name: 'a bullet that runs on',
    profile: withExperience([
      entry({
        description: `Built a dashboard ${'that the regional managers use every single week '.repeat(6)}`,
      }),
    ]),
    expect: 'trigger',
    finding: 'experience.bullet-too-long',
  },
  {
    rule: 'experience.bullet-length',
    name: 'skimmable bullets',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ---------------------------- passive-voice ---------------------------- */
  {
    rule: 'experience.passive-voice',
    name: 'no bullets',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.passive-voice',
    name: 'the achievement has no owner',
    profile: withExperience([
      entry({ description: 'A reporting dashboard was built for the 40 regional managers.' }),
    ]),
    expect: 'trigger',
    finding: 'experience.passive-voice',
  },
  {
    rule: 'experience.passive-voice',
    name: 'active voice',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* -------------------------- description-length ------------------------- */
  {
    rule: 'experience.description-length',
    name: 'no entries',
    profile: withExperience([]),
    expect: 'skip',
  },
  {
    rule: 'experience.description-length',
    name: 'over the 2000-character per-role limit',
    profile: withExperience([
      entry({
        description: 'Built a reporting pipeline that 40 managers rely on weekly. '.repeat(40),
      }),
    ]),
    expect: 'trigger',
    finding: 'experience.description-too-long',
  },
  {
    rule: 'experience.description-length',
    name: 'within the limit',
    profile: withExperience([STRONG]),
    expect: 'pass',
  },

  /* ------------------------------- ordering ------------------------------ */
  {
    rule: 'experience.thin-recent',
    name: 'only the first entry is treated as most recent',
    profile: profile({ experience: [STRONG, entry({ description: 'Built 1 thing.' })] }),
    expect: 'pass',
  },
];

runCases('rules/experience', experienceCases);
