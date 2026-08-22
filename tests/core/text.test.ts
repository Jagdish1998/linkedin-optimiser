import { describe, expect, it } from 'vitest';
import {
  canonicalSkill,
  charCount,
  cleanList,
  countEmoji,
  escapeRegExp,
  findPhrases,
  firstWord,
  gradient,
  hasMetric,
  hasParagraphBreak,
  isShouting,
  leadingWindow,
  normalise,
  ratio,
  sentences,
  toBullets,
  trailingWindow,
  wordCount,
  words,
} from '../../src/core/text';

/**
 * Text helpers.
 *
 * Every one of these must be total: `''` in, something sensible out, never a
 * throw. The rules rely on that to stay free of defensive branching, so the
 * empty-string case is asserted for each.
 *
 * Invisible characters are built from code points rather than written as
 * literals: a literal is unreadable in a diff and silently mangled by the first
 * copy-paste. Same reasoning as in `src/core/text.ts`.
 */

const ZWSP = String.fromCodePoint(0x200b);
const NBSP = String.fromCodePoint(0x00a0);
const BOM = String.fromCodePoint(0xfeff);

describe('normalise', () => {
  it('collapses whitespace and trims', () => {
    expect(normalise('  hello   world \n more  ')).toBe('hello world more');
  });

  it('strips zero-width and non-breaking characters pasted in from elsewhere', () => {
    expect(normalise(`hel${ZWSP}lo world${BOM}`)).toBe('hello world');
  });

  it('replaces a non-breaking space with a real one rather than deleting it', () => {
    // Deleting it would turn 'hello<NBSP>world' into the single word
    // 'helloworld', and every word-boundary match downstream depends on this.
    expect(normalise(`hello${NBSP}world`)).toBe('hello world');
  });

  it('handles an empty string', () => {
    expect(normalise('')).toBe('');
  });
});

describe('charCount', () => {
  it('counts an emoji as one character, not two', () => {
    // `'🚀'.length` is 2. LinkedIn's own counter agrees with code points.
    expect(charCount('🚀')).toBe(1);
    expect(charCount('hi 🚀')).toBe(4);
  });

  it('ignores invisible characters and surrounding whitespace', () => {
    expect(charCount(`  ab${ZWSP}  `)).toBe(2);
    expect(charCount('')).toBe(0);
  });
});

describe('words / wordCount', () => {
  it('splits on whitespace', () => {
    expect(words('one two  three')).toEqual(['one', 'two', 'three']);
    expect(wordCount('one two  three')).toBe(3);
  });

  it('returns an empty array rather than [""] for empty input', () => {
    expect(words('')).toEqual([]);
    expect(wordCount('   ')).toBe(0);
  });
});

describe('sentences', () => {
  it('splits on terminal punctuation', () => {
    expect(sentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?']);
  });

  it('does not split mid-sentence on a decimal', () => {
    expect(sentences('Cut latency to 1.2s across the fleet.')).toHaveLength(1);
  });

  it('handles empty input', () => {
    expect(sentences('')).toEqual([]);
  });
});

describe('toBullets', () => {
  it('splits on newlines and strips bullet glyphs', () => {
    expect(toBullets('• Built a thing\n- Shipped it\n1. Measured it')).toEqual([
      'Built a thing',
      'Shipped it',
      'Measured it',
    ]);
  });

  it('drops blank lines', () => {
    expect(toBullets('a\n\n\nb')).toEqual(['a', 'b']);
  });

  it('treats a description with no newlines as one bullet', () => {
    expect(toBullets('Just the one line.')).toEqual(['Just the one line.']);
  });

  it('handles CRLF line endings from a Windows paste', () => {
    expect(toBullets('a\r\nb')).toEqual(['a', 'b']);
  });

  it('handles empty input', () => {
    expect(toBullets('')).toEqual([]);
  });
});

describe('hasMetric', () => {
  it.each(['grew 40%', 'saved $2,000', 'cut to 1.2s', '₹5 lakh', '3 people'])(
    'finds a figure in "%s"',
    (input) => {
      expect(hasMetric(input)).toBe(true);
    }
  );

  it.each(['improved performance considerably', 'many users', ''])(
    'finds nothing in "%s"',
    (input) => {
      expect(hasMetric(input)).toBe(false);
    }
  );
});

describe('firstWord', () => {
  it('lowercases and strips punctuation', () => {
    expect(firstWord('  •Built, a thing')).toBe('built');
  });

  it('keeps hyphens and apostrophes', () => {
    expect(firstWord('Re-architected the API')).toBe('re-architected');
  });

  it('returns an empty string for empty input', () => {
    expect(firstWord('')).toBe('');
  });
});

describe('findPhrases', () => {
  it('matches case-insensitively and whole-word', () => {
    expect(findPhrases('I was Responsible For the report', ['responsible for'])).toEqual([
      'responsible for',
    ]);
  });

  it('does not match a substring of a longer word', () => {
    expect(findPhrases('internship', ['i'])).toEqual([]);
    expect(findPhrases('classical', ['class'])).toEqual([]);
  });

  it('matches phrases containing non-word characters', () => {
    // The regression this guards: naive `\b` anchoring never matches 'ci/cd'.
    expect(findPhrases('I set up CI/CD pipelines', ['ci/cd'])).toEqual(['ci/cd']);
    expect(findPhrases('a C++ codebase', ['c++'])).toEqual(['c++']);
  });

  it('tolerates flexible whitespace, including a line break', () => {
    expect(findPhrases('responsible\n  for the report', ['responsible for'])).toEqual([
      'responsible for',
    ]);
  });

  it('returns an empty array for empty input on either side', () => {
    expect(findPhrases('', ['anything'])).toEqual([]);
    expect(findPhrases('anything', [])).toEqual([]);
  });
});

describe('isShouting', () => {
  it('flags all-caps text with enough letters to judge', () => {
    expect(isShouting('BACKEND ENGINEER')).toBe(true);
  });

  it('ignores short acronyms', () => {
    expect(isShouting('SQL')).toBe(false);
    expect(isShouting('')).toBe(false);
  });

  it('does not flag sentence case', () => {
    expect(isShouting('Backend Engineer')).toBe(false);
  });
});

describe('countEmoji', () => {
  it('counts pictographic characters', () => {
    expect(countEmoji('Engineer 🚀🔥')).toBe(2);
    expect(countEmoji('Engineer')).toBe(0);
  });
});

describe('hasParagraphBreak', () => {
  it('needs a blank line, not just a newline', () => {
    expect(hasParagraphBreak('a\n\nb')).toBe(true);
    expect(hasParagraphBreak('a\nb')).toBe(false);
    expect(hasParagraphBreak('')).toBe(false);
  });
});

describe('leadingWindow / trailingWindow', () => {
  const text = 'one two three four five six seven eight nine ten';

  it('cuts the leading window on a word boundary', () => {
    const window = leadingWindow(text, 20);
    expect(window.length).toBeLessThanOrEqual(20);
    expect(text.startsWith(window)).toBe(true);
    expect(window.endsWith(' ')).toBe(false);
  });

  it('cuts the trailing window on a word boundary', () => {
    const window = trailingWindow(text, 20);
    expect(window.length).toBeLessThanOrEqual(20);
    expect(text.endsWith(window)).toBe(true);
  });

  it('returns the whole string when it already fits', () => {
    expect(leadingWindow('short', 50)).toBe('short');
    expect(trailingWindow('short', 50)).toBe('short');
  });

  it('handles empty input', () => {
    expect(leadingWindow('', 10)).toBe('');
    expect(trailingWindow('', 10)).toBe('');
  });
});

describe('cleanList', () => {
  it('normalises and drops empties', () => {
    expect(cleanList([' React ', '', '  ', `Node${ZWSP}`])).toEqual(['React', 'Node']);
  });

  it('handles an empty list', () => {
    expect(cleanList([])).toEqual([]);
  });
});

describe('canonicalSkill', () => {
  it('collapses spelling variants to one key', () => {
    const key = canonicalSkill('Node.js');
    expect(canonicalSkill('nodejs')).toBe(key);
    expect(canonicalSkill('node JS')).toBe(key);
  });

  it('keeps genuinely different skills apart', () => {
    expect(canonicalSkill('React')).not.toBe(canonicalSkill('React Native'));
  });

  it('handles empty input', () => {
    expect(canonicalSkill('')).toBe('');
  });
});

describe('ratio', () => {
  it('is 0 when the denominator is 0 rather than NaN', () => {
    expect(ratio(0, 0)).toBe(0);
  });

  it('divides', () => {
    expect(ratio(1, 4)).toBe(0.25);
  });
});

describe('gradient', () => {
  it('is 0 at or below bad and 1 at or above good', () => {
    expect(gradient(0, 0, 10)).toBe(0);
    expect(gradient(-5, 0, 10)).toBe(0);
    expect(gradient(10, 0, 10)).toBe(1);
    expect(gradient(20, 0, 10)).toBe(1);
  });

  it('interpolates in between', () => {
    expect(gradient(5, 0, 10)).toBe(0.5);
  });

  it('works when smaller is better', () => {
    // bad = 4, good = 0: four problems scores 0, none scores 1.
    expect(gradient(4, 4, 0)).toBe(0);
    expect(gradient(0, 4, 0)).toBe(1);
    expect(gradient(2, 4, 0)).toBe(0.5);
  });

  it('does not divide by zero when bad equals good', () => {
    expect(gradient(1, 1, 1)).toBe(1);
    expect(gradient(0, 1, 1)).toBe(0);
  });
});

describe('escapeRegExp', () => {
  it('makes a string safe to embed in a pattern', () => {
    expect(new RegExp(escapeRegExp('c++ (advanced)')).test('c++ (advanced)')).toBe(true);
  });
});
