import { describe, expect, it } from 'vitest';
import { analyzeKeywords } from '../../src/core/keywords';
import { PLACEHOLDER, buildRewrites } from '../../src/core/rewrite';
import { LIMITS } from '../../src/core/data/limits';
import { AUDIENCE_MODES, type AudienceMode, type ProfileInput } from '../../src/core/types';
import { MID_JOB_SEEKER, STRONG_PROFESSIONAL, WEAK_STUDENT, profile } from '../fixtures/profiles';

const build = (input: ProfileInput, mode: AudienceMode = 'jobSeeker') =>
  buildRewrites({ profile: input, mode, keywords: analyzeKeywords(input) });

/** Every bracketed token in a string, e.g. `['[metric]']`. */
const placeholdersIn = (text: string) => text.match(/\[[^\]]+\]/g) ?? [];

const KNOWN_PLACEHOLDERS = Object.values(PLACEHOLDER);

describe('buildRewrites', () => {
  it('is pure', () => {
    expect(build(MID_JOB_SEEKER)).toEqual(build(MID_JOB_SEEKER));
  });

  it('always returns three headline and three about variants', () => {
    for (const input of [profile(), WEAK_STUDENT, MID_JOB_SEEKER, STRONG_PROFESSIONAL]) {
      const rewrites = build(input);
      expect(rewrites.headline).toHaveLength(3);
      expect(rewrites.about).toHaveLength(3);
    }
  });

  it('gives every variant an id, a label, a description, and text', () => {
    const rewrites = build(MID_JOB_SEEKER);
    for (const variant of [...rewrites.headline, ...rewrites.about]) {
      expect(variant.id).toBeTruthy();
      expect(variant.label).toBeTruthy();
      expect(variant.description.length).toBeGreaterThan(20);
      expect(variant.text.trim()).toBeTruthy();
    }
  });

  it('uses distinct ids within each field', () => {
    const rewrites = build(MID_JOB_SEEKER);
    expect(new Set(rewrites.headline.map((v) => v.id)).size).toBe(3);
    expect(new Set(rewrites.about.map((v) => v.id)).size).toBe(3);
  });

  it('produces genuinely different variants rather than three near-copies', () => {
    const rewrites = build(MID_JOB_SEEKER);
    expect(new Set(rewrites.headline.map((v) => v.text)).size).toBe(3);
    expect(new Set(rewrites.about.map((v) => v.text)).size).toBe(3);
  });

  it("keeps headline scaffolds inside LinkedIn's hard limit", () => {
    // A scaffold longer than the field it goes in is worse than useless.
    for (const input of [profile(), WEAK_STUDENT, MID_JOB_SEEKER, STRONG_PROFESSIONAL]) {
      for (const variant of build(input).headline) {
        expect(variant.text.length, variant.id).toBeLessThanOrEqual(LIMITS.headline.hard);
      }
    }
  });

  it('keeps about scaffolds inside the About limit', () => {
    for (const input of [profile(), WEAK_STUDENT, MID_JOB_SEEKER, STRONG_PROFESSIONAL]) {
      for (const variant of build(input).about) {
        expect(variant.text.length, variant.id).toBeLessThanOrEqual(LIMITS.about.hard);
      }
    }
  });

  describe('never invents facts', () => {
    it('marks everything it cannot read off the profile as a placeholder', () => {
      // The invariant that matters most in this module: any gap must be an
      // obvious bracketed placeholder, never a plausible-sounding number.
      const rewrites = build(profile());
      const all = [...rewrites.headline, ...rewrites.about];
      for (const variant of all) {
        for (const placeholder of placeholdersIn(variant.text)) {
          expect(KNOWN_PLACEHOLDERS, `unrecognised placeholder ${placeholder}`).toContain(
            placeholder
          );
        }
      }
    });

    it('invents no digits for an empty profile', () => {
      // No number anywhere means no fabricated metric anywhere.
      for (const variant of [...build(profile()).headline, ...build(profile()).about]) {
        expect(variant.text, variant.id).not.toMatch(/\d/);
      }
    });

    it("quotes the user's own quantified bullet when they have one", () => {
      const rewrites = build(STRONG_PROFESSIONAL, 'professional');
      const impact = rewrites.about.find((variant) => variant.id === 'impact-first');
      expect(impact?.text).toContain('Reduced checkout p99 latency from 800ms to 320ms');
    });

    it('falls back to a placeholder when no bullet is quantified', () => {
      const rewrites = build(WEAK_STUDENT, 'student');
      const impact = rewrites.about.find((variant) => variant.id === 'impact-first');
      expect(impact?.text).toContain(PLACEHOLDER.proof);
    });

    it('uses the real role and skills when the profile has them', () => {
      const rewrites = build(MID_JOB_SEEKER);
      const concise = rewrites.headline.find((variant) => variant.id === 'concise');
      expect(concise?.text).toContain('Data Analyst');
      expect(concise?.text).toContain('SQL');
      expect(concise?.text).not.toContain(PLACEHOLDER.role);
    });
  });

  describe('audience mode', () => {
    it('closes with a call to action in every mode', () => {
      for (const mode of AUDIENCE_MODES) {
        for (const variant of build(MID_JOB_SEEKER, mode).about) {
          expect(variant.text, `${mode}/${variant.id}`).toMatch(
            /reach out|reach me|message me|happy to talk|apply at/i
          );
        }
      }
    });

    it('tells a recruiter to invite candidates, not to ask for work', () => {
      const recruiter = build(MID_JOB_SEEKER, 'recruiter').about[0]?.text ?? '';
      expect(recruiter).toMatch(/hiring/i);
      expect(recruiter).not.toMatch(/open to .* roles/i);
    });

    it('tells a job seeker they are open to work', () => {
      const seeker = build(MID_JOB_SEEKER, 'jobSeeker').about[0]?.text ?? '';
      expect(seeker).toMatch(/open to/i);
    });
  });
});
