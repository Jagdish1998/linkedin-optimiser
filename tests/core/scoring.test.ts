import { describe, expect, it } from 'vitest';
import { AUDIENCE_MODES, SECTION_IDS } from '../../src/core/types';
import {
  GRADE_BANDS,
  GRADE_BLURBS,
  SECTION_LABELS,
  SECTION_WEIGHTS,
  clamp01,
  severityRank,
  toGrade,
  weightedMean,
} from '../../src/core/scoring';

describe('SECTION_WEIGHTS', () => {
  // If a row does not sum to 100 the overall score silently stops meaning
  // "percent", which is the number the whole UI is built around.
  for (const mode of AUDIENCE_MODES) {
    it(`${mode} weights sum to 100`, () => {
      const row = SECTION_WEIGHTS[mode];
      const total = SECTION_IDS.reduce((sum, section) => sum + row[section], 0);
      expect(total).toBe(100);
    });

    it(`${mode} gives every section a positive weight`, () => {
      for (const section of SECTION_IDS) {
        expect(SECTION_WEIGHTS[mode][section]).toBeGreaterThan(0);
      }
    });
  }

  it('labels every section', () => {
    for (const section of SECTION_IDS) {
      expect(SECTION_LABELS[section]).toBeTruthy();
    }
  });
});

describe('toGrade', () => {
  it.each([
    [100, 'A'],
    [90, 'A'],
    [89, 'B'],
    [75, 'B'],
    [74, 'C'],
    [60, 'C'],
    [59, 'D'],
    [45, 'D'],
    [44, 'F'],
    [0, 'F'],
  ])('%i → %s', (score, grade) => {
    expect(toGrade(score)).toBe(grade);
  });

  it('has a blurb for every grade', () => {
    for (const band of GRADE_BANDS) {
      expect(GRADE_BLURBS[band.grade]).toBeTruthy();
    }
  });

  it('is monotonic across the whole range', () => {
    // A higher score must never yield a worse grade.
    const order = ['F', 'D', 'C', 'B', 'A'];
    let previous = 0;
    for (let score = 0; score <= 100; score++) {
      const rank = order.indexOf(toGrade(score));
      expect(rank).toBeGreaterThanOrEqual(previous);
      previous = rank;
    }
  });
});

describe('clamp01', () => {
  it.each([
    [-1, 0],
    [0, 0],
    [0.5, 0.5],
    [1, 1],
    [2, 1],
  ])('%s → %s', (input, expected) => {
    expect(clamp01(input)).toBe(expected);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'fails safe on %s',
    (input) => {
      // A non-finite score means a rule has a bug. Scoring it 0 rather than
      // clamping Infinity up to 1 means the bug shows up as a suspicious score
      // instead of silently awarding full marks.
      expect(clamp01(input)).toBe(0);
    }
  );
});

describe('weightedMean', () => {
  it('returns null with nothing to average', () => {
    expect(weightedMean([])).toBeNull();
  });

  it('returns null when every weight is zero', () => {
    // Not 0: a section with no scoreable rules must drop out of the overall
    // score rather than drag it to zero.
    expect(weightedMean([{ score: 1, weight: 0 }])).toBeNull();
  });

  it('weights entries', () => {
    expect(
      weightedMean([
        { score: 1, weight: 3 },
        { score: 0, weight: 1 },
      ])
    ).toBe(0.75);
  });

  it('ignores zero-weight entries rather than counting them as zero', () => {
    expect(
      weightedMean([
        { score: 1, weight: 1 },
        { score: 0, weight: 0 },
      ])
    ).toBe(1);
  });
});

describe('severityRank', () => {
  it('orders worst first', () => {
    expect(severityRank('critical')).toBeLessThan(severityRank('important'));
    expect(severityRank('important')).toBeLessThan(severityRank('polish'));
  });
});
