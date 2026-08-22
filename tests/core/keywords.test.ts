import { describe, expect, it } from 'vitest';
import { ROLE_TRACKS, findRoleTrack, groupedRoleTracks } from '../../src/core/data/roleKeywords';
import { analyzeKeywords, searchableText } from '../../src/core/keywords';
import { profile } from '../fixtures/profiles';

describe('ROLE_TRACKS', () => {
  it('has unique ids', () => {
    const ids = ROLE_TRACKS.map((track) => track.id);
    expect(ids).toHaveLength(new Set(ids).size);
  });

  it('gives every track must-have keywords, since coverage divides by them', () => {
    for (const track of ROLE_TRACKS) {
      expect(track.must.length, `${track.id} has no must keywords`).toBeGreaterThan(0);
      expect(track.label).toBeTruthy();
      expect(track.group).toBeTruthy();
    }
  });

  it('keeps every keyword lowercase, since matching assumes it', () => {
    for (const track of ROLE_TRACKS) {
      for (const keyword of [...track.must, ...track.nice]) {
        expect(keyword, `${track.id}: "${keyword}"`).toBe(keyword.toLowerCase());
      }
    }
  });

  it('does not list the same keyword as both must and nice', () => {
    for (const track of ROLE_TRACKS) {
      const overlap = track.must.filter((keyword) => track.nice.includes(keyword));
      expect(overlap, `${track.id} lists ${overlap.join(', ')} twice`).toEqual([]);
    }
  });
});

describe('findRoleTrack', () => {
  it('finds a track by id', () => {
    expect(findRoleTrack('software-engineering')?.label).toBe('Software Engineer');
  });

  it('returns null for "" and for an unknown id', () => {
    expect(findRoleTrack('')).toBeNull();
    expect(findRoleTrack('astronaut')).toBeNull();
  });
});

describe('groupedRoleTracks', () => {
  it('preserves every track exactly once', () => {
    const grouped = groupedRoleTracks();
    const flat = grouped.flatMap((group) => group.tracks);
    expect(flat).toHaveLength(ROLE_TRACKS.length);
    expect(new Set(flat.map((track) => track.id)).size).toBe(ROLE_TRACKS.length);
  });

  it('produces one entry per distinct group', () => {
    const grouped = groupedRoleTracks();
    const labels = grouped.map((group) => group.group);
    expect(labels).toHaveLength(new Set(labels).size);
  });
});

describe('searchableText', () => {
  it('includes every field a keyword could legitimately appear in', () => {
    const text = searchableText(
      profile({
        headline: 'H',
        about: 'A',
        skills: ['S'],
        experience: [{ id: 'e1', title: 'T', organisation: 'O', description: 'D' }],
      })
    );
    for (const fragment of ['H', 'A', 'S', 'T', 'O', 'D']) {
      expect(text).toContain(fragment);
    }
  });

  it('returns an empty string for an empty profile', () => {
    expect(searchableText(profile())).toBe('');
  });
});

describe('analyzeKeywords', () => {
  it('returns a null analysis when no target role is chosen', () => {
    const analysis = analyzeKeywords(profile({ about: 'api testing git' }));
    expect(analysis.roleId).toBeNull();
    expect(analysis.roleLabel).toBeNull();
    expect(analysis.coverage).toBe(0);
    expect(analysis.missing).toEqual([]);
  });

  it('scores coverage over must keywords only', () => {
    const track = findRoleTrack('software-engineering');
    if (!track) throw new Error('fixture track missing');

    const analysis = analyzeKeywords(
      profile({ targetRole: 'software-engineering', about: track.must.join(' ') })
    );
    expect(analysis.coverage).toBe(1);
    expect(analysis.missing).toEqual([]);
  });

  it('does not let nice keywords inflate coverage', () => {
    const track = findRoleTrack('software-engineering');
    if (!track) throw new Error('fixture track missing');

    // Only bonus keywords present: they are reported, but coverage stays 0.
    const analysis = analyzeKeywords(
      profile({ targetRole: 'software-engineering', about: track.nice.join(' ') })
    );
    expect(analysis.coverage).toBe(0);
    expect(analysis.missing).toEqual([...track.must]);
    expect(analysis.present.length).toBeGreaterThan(0);
  });

  it('counts a keyword present only as a skill, because LinkedIn indexes skills', () => {
    const analysis = analyzeKeywords(
      profile({ targetRole: 'software-engineering', skills: ['git'] })
    );
    expect(analysis.present).toContain('git');
    expect(analysis.missing).not.toContain('git');
  });

  it('partitions must keywords into present and missing with nothing lost', () => {
    const track = findRoleTrack('data-analytics');
    if (!track) throw new Error('fixture track missing');

    const half = track.must.slice(0, Math.ceil(track.must.length / 2));
    const analysis = analyzeKeywords(
      profile({ targetRole: 'data-analytics', about: half.join(' ') })
    );
    const covered = track.must.filter((keyword) => !analysis.missing.includes(keyword));
    expect(covered.length + analysis.missing.length).toBe(track.must.length);
    expect(analysis.coverage).toBeCloseTo(covered.length / track.must.length, 10);
  });
});
