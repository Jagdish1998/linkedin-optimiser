import { describe, expect, it } from 'vitest';
import { analyze, createEmptyProfile, sortFindings } from '../../src/core/analyze';
import { SECTION_WEIGHTS } from '../../src/core/scoring';
import { AUDIENCE_MODES, SECTION_IDS, type Finding, type ProfileInput } from '../../src/core/types';
import {
  COMPLETE_CHECKLIST,
  FIXED_NOW,
  MID_JOB_SEEKER,
  STRONG_PROFESSIONAL,
  WEAK_STUDENT,
} from '../fixtures/profiles';

const run = (profileInput: ProfileInput, mode: Parameters<typeof analyze>[1] = 'jobSeeker') =>
  analyze(profileInput, mode, { now: FIXED_NOW });

describe('analyze', () => {
  it('is pure — the same input gives a deeply equal report', () => {
    expect(run(MID_JOB_SEEKER)).toEqual(run(MID_JOB_SEEKER));
  });

  it('does not mutate the profile it is given', () => {
    const snapshot = structuredClone(WEAK_STUDENT);
    run(WEAK_STUDENT, 'student');
    expect(WEAK_STUDENT).toEqual(snapshot);
  });

  it('stamps the injected timestamp rather than reading the clock', () => {
    expect(run(MID_JOB_SEEKER).generatedAt).toBe(FIXED_NOW);
    expect(analyze(MID_JOB_SEEKER, 'jobSeeker').generatedAt).toBe('');
  });

  it('scores an empty profile at zero without throwing', () => {
    const report = run(createEmptyProfile());
    expect(report.overall).toBe(0);
    expect(report.grade).toBe('F');
    expect(report.findings.length).toBeGreaterThan(0);
  });

  it('scores every section and keeps the overall score in range', () => {
    for (const mode of AUDIENCE_MODES) {
      const report = run(STRONG_PROFESSIONAL, mode);
      expect(report.sections.map((section) => section.section)).toEqual([...SECTION_IDS]);
      expect(report.overall).toBeGreaterThanOrEqual(0);
      expect(report.overall).toBeLessThanOrEqual(100);
    }
  });

  it('ranks the three fixtures in the expected order', () => {
    const weak = run(WEAK_STUDENT, 'student').overall;
    const mid = run(MID_JOB_SEEKER, 'jobSeeker').overall;
    const strong = run(STRONG_PROFESSIONAL, 'professional').overall;
    expect(weak).toBeLessThan(mid);
    expect(mid).toBeLessThan(strong);
  });

  it('flags the three headline student problems on a weak student profile', () => {
    // These are the failures the tool exists to catch. If a refactor stops them
    // firing, the product is broken regardless of what the other tests say.
    const ids = run(WEAK_STUDENT, 'student').findings.map((finding) => finding.id);
    expect(ids).toContain('headline.default-only');
    expect(ids).toContain('experience.no-quantification');
    expect(ids).toContain('skills.too-few');
  });

  it('gives a well-built profile a strong grade', () => {
    const report = run(STRONG_PROFESSIONAL, 'professional');
    expect(report.overall).toBeGreaterThanOrEqual(85);
    expect(report.findings.filter((finding) => finding.severity === 'critical')).toHaveLength(0);
  });

  describe('section weights', () => {
    it('renormalises to sum to 1 across scored sections', () => {
      const report = run(MID_JOB_SEEKER);
      const total = report.sections.reduce((sum, section) => sum + section.weight, 0);
      expect(total).toBeCloseTo(1, 10);
    });

    it('gives an unscored section zero weight', () => {
      const report = run(MID_JOB_SEEKER);
      for (const section of report.sections) {
        if (section.score === null) expect(section.weight).toBe(0);
      }
    });

    it('reweights by audience mode', () => {
      // Experience matters more to a job seeker than to a student, and the
      // report's weights should show it.
      const student = run(STRONG_PROFESSIONAL, 'student');
      const seeker = run(STRONG_PROFESSIONAL, 'jobSeeker');
      const weightOf = (report: typeof student, section: 'experience') =>
        report.sections.find((s) => s.section === section)?.weight ?? 0;
      expect(weightOf(seeker, 'experience')).toBeGreaterThan(weightOf(student, 'experience'));
      expect(SECTION_WEIGHTS.jobSeeker.experience).toBeGreaterThan(
        SECTION_WEIGHTS.student.experience
      );
    });
  });

  describe('mode gating', () => {
    it('never suggests Open to Work to someone not looking', () => {
      const ids = run(createEmptyProfile(), 'professional').findings.map((f) => f.id);
      expect(ids).not.toContain('completeness.not-open-to-work');
    });

    it('suggests it to a job seeker', () => {
      const ids = run(createEmptyProfile(), 'jobSeeker').findings.map((f) => f.id);
      expect(ids).toContain('completeness.not-open-to-work');
    });

    it('only suggests the hiring badge to recruiters', () => {
      expect(run(createEmptyProfile(), 'recruiter').findings.map((f) => f.id)).toContain(
        'completeness.not-hiring-badge'
      );
      expect(run(createEmptyProfile(), 'student').findings.map((f) => f.id)).not.toContain(
        'completeness.not-hiring-badge'
      );
    });

    it('does not penalise a student for the rules that do not apply to them', () => {
      // The gated rules must drop out of scoring, not score zero. A student and
      // a professional with the same complete checklist should both max out.
      const complete = { ...createEmptyProfile(), checklist: COMPLETE_CHECKLIST };
      for (const mode of AUDIENCE_MODES) {
        const basics = run(complete, mode).sections.find((s) => s.section === 'completeness');
        expect(basics?.score, `completeness should be 100 for ${mode}`).toBe(100);
      }
    });
  });

  describe('findings', () => {
    it('sorts worst first', () => {
      const report = run(WEAK_STUDENT, 'student');
      const ranks = report.findings.map((finding) =>
        ['critical', 'important', 'polish'].indexOf(finding.severity)
      );
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    });

    it('takes topFixes from the front of the sorted list', () => {
      const report = run(WEAK_STUDENT, 'student');
      expect(report.topFixes).toEqual(report.findings.slice(0, 3));
    });

    it('gives every finding a why, a fix, and a section-namespaced id', () => {
      const report = run(WEAK_STUDENT, 'student');
      for (const finding of report.findings) {
        expect(finding.why.length).toBeGreaterThan(20);
        expect(finding.fix.length).toBeGreaterThan(20);
        expect(finding.id.startsWith(`${finding.section}.`)).toBe(true);
      }
    });

    it('never reports the same finding id twice', () => {
      const report = run(WEAK_STUDENT, 'student');
      const ids = report.findings.map((finding) => finding.id);
      expect(ids).toHaveLength(new Set(ids).size);
    });

    it('flattens the section findings without losing any', () => {
      const report = run(WEAK_STUDENT, 'student');
      const fromSections = report.sections.flatMap((section) => section.findings);
      expect(report.findings).toHaveLength(fromSections.length);
    });
  });

  describe('monotonicity', () => {
    /**
     * The property that makes the score trustworthy: improving the profile can
     * never lower it. Without this, a user acts on our advice, watches the
     * number drop, and rightly stops believing the tool.
     */
    const improvements: { name: string; apply: (p: ProfileInput) => ProfileInput }[] = [
      {
        name: 'fixing the headline',
        apply: (p) => ({
          ...p,
          headline:
            'CS Student | React & Node | Built an app 300 students use | Seeking SDE internships',
        }),
      },
      {
        name: 'writing an About section',
        apply: (p) => ({
          ...p,
          about: [
            'I build web apps that people on my campus actually use.',
            '',
            'My timetable app has 300 weekly users and cut the time it takes to plan a term from 40 minutes to 5.',
            '',
            'I work in React, Node, and PostgreSQL, and I am comfortable with git, testing, and deploying my own code.',
            '',
            'Looking for SDE internships for Summer 2026 — reach out at hello@example.com.',
          ].join('\n'),
        }),
      },
      {
        name: 'quantifying the experience',
        apply: (p) => ({
          ...p,
          experience: [
            {
              id: 'e1',
              title: 'Software Engineering Intern',
              organisation: 'Campus Labs',
              description: [
                'Built a timetable app now used by 300 students each week.',
                'Cut the API response time from 900ms to 180ms by adding an index.',
                'Wrote the test suite that caught 12 regressions before release.',
              ].join('\n'),
            },
          ],
        }),
      },
      {
        name: 'adding skills',
        apply: (p) => ({
          ...p,
          skills: [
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
            'React',
            'Node.js',
            'PostgreSQL',
            'TypeScript',
            'Docker',
          ],
        }),
      },
      {
        name: 'completing the profile basics',
        apply: (p) => ({ ...p, checklist: COMPLETE_CHECKLIST }),
      },
    ];

    it('never lowers the score as fixes are applied in sequence', () => {
      let current = WEAK_STUDENT;
      let score = run(current, 'student').overall;

      for (const improvement of improvements) {
        current = improvement.apply(current);
        const next = run(current, 'student').overall;
        expect(
          next,
          `${improvement.name} lowered the score from ${score} to ${next}`
        ).toBeGreaterThanOrEqual(score);
        score = next;
      }

      // And the accumulated fixes should get a student to a good grade.
      expect(score).toBeGreaterThanOrEqual(85);
    });

    it('holds for each fix applied on its own', () => {
      const baseline = run(WEAK_STUDENT, 'student').overall;
      for (const improvement of improvements) {
        const after = run(improvement.apply(WEAK_STUDENT), 'student').overall;
        expect(after, `${improvement.name} alone lowered the score`).toBeGreaterThanOrEqual(
          baseline
        );
      }
    });

    it('holds in every audience mode', () => {
      for (const mode of AUDIENCE_MODES) {
        const baseline = run(WEAK_STUDENT, mode).overall;
        const improved = improvements.reduce(
          (p, improvement) => improvement.apply(p),
          WEAK_STUDENT
        );
        expect(run(improved, mode).overall, `regressed in ${mode}`).toBeGreaterThanOrEqual(
          baseline
        );
      }
    });
  });
});

describe('sortFindings', () => {
  const make = (
    id: string,
    severity: Finding['severity'],
    section: Finding['section']
  ): Finding => ({
    id,
    section,
    severity,
    title: 't',
    why: 'w',
    fix: 'f',
  });

  it('orders by severity, then section order, then id', () => {
    const sorted = sortFindings([
      make('skills.b', 'polish', 'skills'),
      make('about.a', 'critical', 'about'),
      make('headline.a', 'critical', 'headline'),
      make('skills.a', 'polish', 'skills'),
    ]);
    expect(sorted.map((finding) => finding.id)).toEqual([
      'headline.a',
      'about.a',
      'skills.a',
      'skills.b',
    ]);
  });

  it('does not mutate its input', () => {
    const input = [make('b.a', 'polish', 'skills'), make('a.a', 'critical', 'headline')];
    const copy = [...input];
    sortFindings(input);
    expect(input).toEqual(copy);
  });
});
