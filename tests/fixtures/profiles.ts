import { createEmptyChecklist, createEmptyProfile } from '../../src/core/analyze';
import type { ExperienceEntry, ProfileChecklist, ProfileInput } from '../../src/core/types';

/**
 * Shared profile fixtures.
 *
 * Three profiles spanning the range the tool sees in practice, plus small
 * builders for one-off cases. The golden-report snapshots in
 * `tests/core/report.snapshot.test.ts` are taken against these, so changing one
 * will (correctly) change those snapshots — review the diff rather than
 * blind-updating it.
 */

/** Fixed timestamp so reports are byte-identical between runs. */
export const FIXED_NOW = '2026-01-15T09:00:00.000Z';

export function entry(overrides: Partial<ExperienceEntry> = {}): ExperienceEntry {
  return {
    id: 'e1',
    title: 'Software Engineering Intern',
    organisation: 'Acme',
    description: 'Built a thing.',
    ...overrides,
  };
}

export function profile(overrides: Partial<ProfileInput> = {}): ProfileInput {
  return { ...createEmptyProfile(), ...overrides };
}

/** A profile with a single field set — the quickest way to isolate one rule. */
export function withHeadline(headline: string): ProfileInput {
  return profile({ headline });
}

export function withAbout(about: string): ProfileInput {
  return profile({ about });
}

export function withExperience(entries: ExperienceEntry[]): ProfileInput {
  return profile({ experience: entries });
}

export function withSkills(skills: string[], targetRole = ''): ProfileInput {
  return profile({ skills, targetRole });
}

/** Everything on the checklist answered "no", then the given fields overridden. */
export function withChecklist(overrides: Partial<ProfileChecklist> = {}): ProfileInput {
  return profile({ checklist: { ...createEmptyChecklist(), ...overrides } });
}

/** Everything on the checklist answered "yes". The baseline for a "pass" case. */
export const COMPLETE_CHECKLIST: ProfileChecklist = {
  hasPhoto: true,
  hasBanner: true,
  hasCustomUrl: true,
  hasLocation: true,
  hasFeatured: true,
  recommendationCount: 3,
  openToWork: true,
  hiring: true,
};

/* -------------------------------------------------------------------------- */
/* Golden fixtures                                                            */
/* -------------------------------------------------------------------------- */

/**
 * The profile this tool exists for: a real student's first attempt. Default
 * headline, no About, one duty-shaped bullet, three skills, nothing filled in.
 */
export const WEAK_STUDENT: ProfileInput = {
  headline: 'Student at Delhi University',
  about: '',
  experience: [
    {
      id: 'e1',
      title: 'Intern',
      organisation: '',
      description: 'Responsible for helping the team with various tasks.',
    },
  ],
  skills: ['MS Office', 'Teamwork', 'Communication'],
  targetRole: 'software-engineering',
  checklist: { ...createEmptyChecklist(), hasPhoto: true },
};

/** Mid-strength: the basics are done, the evidence is thin. */
export const MID_JOB_SEEKER: ProfileInput = {
  headline: 'Data Analyst | SQL & Power BI | Helping retail teams act on their numbers',
  about: [
    'I turn messy retail data into decisions people actually make.',
    '',
    'Over the last two years I have built reporting for a 40-store chain, cutting the weekly close from 3 days to 4 hours.',
    '',
    'Comfortable with SQL, Power BI, Excel, and Python for the awkward jobs.',
  ].join('\n'),
  experience: [
    {
      id: 'e1',
      title: 'Data Analyst',
      organisation: 'Northgate Retail',
      description: [
        'Built 12 Power BI dashboards used by the regional managers every week.',
        'Automated the weekly sales report, cutting it from 3 days to 4 hours.',
        'Worked on the data quality backlog with the engineering team.',
      ].join('\n'),
    },
    {
      id: 'e2',
      title: 'Analytics Intern',
      organisation: 'Northgate Retail',
      description: 'Cleaned and documented 18 months of transaction data.',
    },
  ],
  skills: ['SQL', 'Power BI', 'Excel', 'Python', 'dashboard', 'reporting', 'data cleaning'],
  targetRole: 'data-analytics',
  checklist: {
    hasPhoto: true,
    hasBanner: true,
    hasCustomUrl: true,
    hasLocation: true,
    hasFeatured: false,
    recommendationCount: 1,
    openToWork: true,
    hiring: false,
  },
};

/** What a finished profile looks like — used to prove the top of the range. */
export const STRONG_PROFESSIONAL: ProfileInput = {
  headline:
    'Senior Backend Engineer | Distributed systems & Go | Cut checkout latency 60% for 4M users',
  about: [
    'I cut a payment platform serving 4M users from 800ms to 320ms at p99, and I have been chasing problems like that ever since.',
    '',
    'I work on the unglamorous parts of distributed systems: idempotency, back-pressure, and the migration nobody wants to own. Most recently I led the move of 140 services off a shared database with no customer-visible downtime.',
    '',
    'Day to day: Go, PostgreSQL, Kafka, Kubernetes, and a lot of time reading other people’s traces.',
    '',
    'Always happy to talk about systems that have outgrown their first design. Reach me at hello@example.com.',
  ].join('\n'),
  experience: [
    {
      id: 'e1',
      title: 'Senior Backend Engineer',
      organisation: 'Fintech Co',
      description: [
        'Reduced checkout p99 latency from 800ms to 320ms across 4M monthly users.',
        'Led the migration of 140 services off a shared PostgreSQL instance with zero downtime.',
        'Mentored 4 engineers, 2 of whom were promoted within 18 months.',
        'Automated the release pipeline, taking deploys from weekly to 12 per day.',
      ].join('\n'),
    },
    {
      id: 'e2',
      title: 'Backend Engineer',
      organisation: 'Logistics Startup',
      description: [
        'Built the routing API that now handles 90k requests per minute at peak.',
        'Cut infrastructure spend 35% by right-sizing 60 over-provisioned services.',
      ].join('\n'),
    },
  ],
  skills: [
    'Go',
    'PostgreSQL',
    'Kafka',
    'Kubernetes',
    'distributed systems',
    'api',
    'testing',
    'git',
    'debug',
    'deploy',
    'algorithms',
    'data structures',
    'review',
    'code',
    'software',
    'observability',
  ],
  targetRole: 'backend-engineering',
  checklist: {
    hasPhoto: true,
    hasBanner: true,
    hasCustomUrl: true,
    hasLocation: true,
    hasFeatured: true,
    recommendationCount: 6,
    openToWork: false,
    hiring: false,
  },
};
