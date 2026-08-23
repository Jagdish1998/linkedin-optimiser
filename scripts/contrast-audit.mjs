/**
 * Throwaway WCAG contrast audit. Not part of the build — run it by hand:
 *   node scripts/contrast-audit.mjs
 *
 * It parses the real hex values out of src/styles/tokens.css rather than taking
 * a copy, so it cannot drift from the palette it is auditing. Every pair listed
 * in PAIRS is one that actually appears in a component; the `size` field says
 * which threshold applies (4.5:1 body, 3:1 large text and graphics).
 */
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

/** All `--color-*: #hex` declarations from the @theme block. */
const COLORS = new Map();
for (const [, name, hex] of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
  COLORS.set(name, hex.toLowerCase());
}

/** Semantic roles, resolved per mode. `#ffffff` and var() references both. */
function roles(block) {
  const scope = css.slice(css.indexOf(block));
  const end = scope.indexOf('\n  }');
  const body = scope.slice(0, end);
  const out = new Map();
  for (const [, name, value] of body.matchAll(/--ui-([a-z]+):\s*([^;]+);/g)) {
    const v = value.trim();
    const ref = /^var\(--color-([a-z0-9-]+)\)$/.exec(v);
    out.set(name, ref ? COLORS.get(ref[1]) : v.toLowerCase());
  }
  return out;
}

const LIGHT = roles(':root {');
const DARK = roles('.dark {');

const resolve = (token, mode) => {
  if (token === 'white') return '#ffffff';
  const ui = (mode === 'dark' ? DARK : LIGHT).get(token);
  if (ui) return ui;
  const color = COLORS.get(token);
  if (!color) throw new Error(`unknown token: ${token}`);
  return color;
};

const channel = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

const luminance = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * Thresholds:
 *   'body'  → 4.5:1. Text under 24px, or under 18.66px bold.
 *   'large' → 3:1. Text at 24px+ / 18.66px+ bold, and the graphical objects
 *             covered by WCAG 1.4.11.
 *   'deco'  → reported but never failed. Pure decoration, which 1.4.11 exempts
 *             by name. Only for colour that carries nothing a reader needs: see
 *             the ring-stroke note below before adding anything here.
 */
const PAIRS = [
  // --- body text on the three surfaces ---
  ['strong', 'page', 'body', 'body text on the page'],
  ['strong', 'card', 'body', 'body text on a card'],
  ['strong', 'sunken', 'body', 'body text on a sunken panel'],
  ['muted', 'page', 'body', 'secondary text on the page'],
  ['muted', 'card', 'body', 'secondary text on a card'],
  ['muted', 'sunken', 'body', 'secondary text on a sunken panel'],
  ['subtle', 'page', 'body', 'tertiary text on the page'],
  ['subtle', 'card', 'body', 'tertiary text on a card'],
  ['subtle', 'sunken', 'body', 'tertiary text on a sunken panel'],

  // --- the big score number, per band: `scoreTone().text` at 6xl ---
  ['success-700', 'card', 'large', 'score 90+ number, light'],
  ['accent-600', 'card', 'large', 'score 75-89 number, light'],
  ['brand-600', 'card', 'large', 'score 60-74 number, light'],
  ['important-700', 'card', 'large', 'score 45-59 number, light'],
  ['critical-700', 'card', 'large', 'score <45 number, light'],
  ['success-400', 'card', 'large', 'score 90+ number, dark'],
  ['accent-400', 'card', 'large', 'score 75-89 number, dark'],
  ['brand-400', 'card', 'large', 'score 60-74 number, dark'],
  ['important-400', 'card', 'large', 'score 45-59 number, dark'],
  ['critical-400', 'card', 'large', 'score <45 number, dark'],

  // --- the same bands as 14px semibold in ScorePip and SectionBar. This is the
  //     strict case for `scoreTone().text`, and it is why three bands sit below
  //     600. Checked against `sunken` too: SectionBar's row is a button with
  //     `hover:bg-sunken`, so the number lands on that surface half the time. ---
  ['success-700', 'card', 'body', 'section score 90+, light'],
  ['accent-600', 'card', 'body', 'section score 75-89, light'],
  ['brand-600', 'card', 'body', 'section score 60-74, light'],
  ['important-700', 'card', 'body', 'section score 45-59, light'],
  ['critical-700', 'card', 'body', 'section score <45, light'],
  ['success-700', 'sunken', 'body', 'section score 90+ hovered, light'],
  ['accent-600', 'sunken', 'body', 'section score 75-89 hovered, light'],
  ['brand-600', 'sunken', 'body', 'section score 60-74 hovered, light'],
  ['important-700', 'sunken', 'body', 'section score 45-59 hovered, light'],
  ['critical-700', 'sunken', 'body', 'section score <45 hovered, light'],
  ['success-400', 'sunken', 'body', 'section score 90+ hovered, dark'],
  ['accent-400', 'sunken', 'body', 'section score 75-89 hovered, dark'],
  ['brand-400', 'sunken', 'body', 'section score 60-74 hovered, dark'],
  ['important-400', 'sunken', 'body', 'section score 45-59 hovered, dark'],
  ['critical-400', 'sunken', 'body', 'section score <45 hovered, dark'],
  // The header's `ScoreChip` puts the same bands at 14px bold on a card in dark
  // mode, which the 6xl rows above only cover at the 3:1 'large' threshold.
  ['success-400', 'card', 'body', 'header score chip 90+, dark'],
  ['accent-400', 'card', 'body', 'header score chip 75-89, dark'],
  ['brand-400', 'card', 'body', 'header score chip 60-74, dark'],
  ['important-400', 'card', 'body', 'header score chip 45-59, dark'],
  ['critical-400', 'card', 'body', 'header score chip <45, dark'],

  // --- badges: text on its own tinted fill ---
  ['critical-700', 'critical-50', 'body', 'critical badge, light'],
  ['important-700', 'important-50', 'body', 'important badge, light'],
  ['polish-700', 'polish-50', 'body', 'polish badge, light'],
  ['success-700', 'success-50', 'body', 'success badge, light'],
  ['brand-700', 'brand-50', 'body', 'brand badge, light'],
  ['critical-100', 'critical-950', 'body', 'critical badge, dark'],
  ['important-100', 'important-950', 'body', 'important badge, dark'],
  ['polish-100', 'polish-950', 'body', 'polish badge, dark'],
  ['success-100', 'success-950', 'body', 'success badge, dark'],
  ['brand-100', 'brand-950', 'body', 'brand badge, dark'],

  // --- the privacy banner, the most important paragraph on the page ---
  ['success-700', 'success-50', 'body', 'privacy banner, light'],
  ['success-100', 'success-950', 'body', 'privacy banner, dark'],

  /* --- the section navigation's active pill: `sectionHue()` in lib/tone.ts.
     Each of the five sections tints the current pill in its own hue, so the
     label is that hue's 700 on its 50 in light mode and its 100 on its 950 in
     dark. Three of the five pairs are already above as badge colours; the two
     new families are listed here. --- */
  ['hype-700', 'hype-50', 'body', 'About pill label, light'],
  ['hype-100', 'hype-950', 'body', 'About pill label, dark'],
  ['accent-700', 'accent-50', 'body', 'Experience pill label, light'],
  ['accent-100', 'accent-950', 'body', 'Experience pill label, dark'],

  /* --- and the score sitting *inside* that tinted pill, which is a
     `scoreTone()` colour on a `sectionHue()` fill — so any band can land on any
     tint, 25 combinations per mode. Bounded rather than enumerated: `brand-50`
     is the darkest of the five light tints and `brand-950` the lightest of the
     five dark ones, so every band clearing these clears all twenty-five.

     Worth knowing why this is not simply assumed safe: all five light tints are
     *lighter* than `--ui-sunken`, which the band colours are already audited
     against above, so light mode was never in question. Dark mode is the real
     check — `brand-950` is marginally lighter than `ink-800`. --- */
  ['success-700', 'brand-50', 'body', 'pill score 90+ on the darkest tint, light'],
  ['accent-600', 'brand-50', 'body', 'pill score 75-89 on the darkest tint, light'],
  ['brand-600', 'brand-50', 'body', 'pill score 60-74 on the darkest tint, light'],
  ['important-700', 'brand-50', 'body', 'pill score 45-59 on the darkest tint, light'],
  ['critical-700', 'brand-50', 'body', 'pill score <45 on the darkest tint, light'],
  ['success-400', 'brand-950', 'body', 'pill score 90+ on the lightest tint, dark'],
  ['accent-400', 'brand-950', 'body', 'pill score 75-89 on the lightest tint, dark'],
  ['brand-400', 'brand-950', 'body', 'pill score 60-74 on the lightest tint, dark'],
  ['important-400', 'brand-950', 'body', 'pill score 45-59 on the lightest tint, dark'],
  ['critical-400', 'brand-950', 'body', 'pill score <45 on the lightest tint, dark'],

  // --- inline warning text on its own chip fill, and the field counters ---
  ['important-700', 'important-100', 'body', 'placeholder chip in a rewrite, light'],
  ['important-100', 'important-950', 'body', 'placeholder chip in a rewrite, dark'],
  ['critical-600', 'card', 'body', 'over-limit field counter, light'],
  ['critical-400', 'card', 'body', 'over-limit field counter, dark'],
  ['important-700', 'card', 'body', 'near-limit field counter, light'],
  ['important-400', 'card', 'body', 'near-limit field counter, dark'],

  // --- banner edges in dark mode. These 1px borders are what make a tinted
  //     panel read as a distinct block on near-black, so they are held to 3:1
  //     against their own fill. They use `-600`, not `-700`: a 700 on a 950 is
  //     around 2.1:1, which is not an edge, it is a rumour. ---
  ['success-600', 'success-950', 'large', 'privacy banner border, dark'],
  ['critical-600', 'critical-950', 'large', 'error banner border, dark'],
  ['important-600', 'important-950', 'large', 'warning banner border, dark'],
  // The fill itself is deliberately a whisper — a tint that hints at the tone
  // without turning a paragraph into a slab. The border above is what defines
  // the block, so this one is reported for information only.
  ['success-950', 'page', 'deco', 'privacy banner fill vs page, dark'],

  // --- white text on every stop of --gradient-cta. All of it: the primary
  //     button, the logo tile, the grade sticker and the numbered steps all put
  //     white on this, and the label crosses every stop. ---
  ['white', 'brand-700', 'body', 'CTA label, gradient stop 0%'],
  ['white', 'brand-600', 'body', 'CTA label, gradient stop 40%'],
  ['white', 'hype-600', 'body', 'CTA label, gradient stop 100%'],
  ['brand-600', 'card', 'large', 'CTA edge against a card (control boundary)'],
  ['hype-600', 'card', 'large', 'CTA edge against a card, fuchsia end'],

  // --- gradient-text, painted onto display headings. Audited at 'large' because
  //     the utility is documented display-only in global.css and every use is
  //     30px bold or larger — a gradient has no single ratio, so the constraint
  //     has to be "safe at every stop for the sizes it is allowed at". Against
  //     page *and* sunken: the "How it works" heading sits on a sunken band. ---
  ['brand-600', 'page', 'large', 'gradient-text stop 0%, light'],
  ['hype-600', 'page', 'large', 'gradient-text stop 55%, light'],
  ['accent-600', 'page', 'large', 'gradient-text stop 100%, light'],
  ['brand-600', 'sunken', 'large', 'gradient-text on sunken, stop 0%, light'],
  ['hype-600', 'sunken', 'large', 'gradient-text on sunken, stop 55%, light'],
  ['accent-600', 'sunken', 'large', 'gradient-text on sunken, stop 100%, light'],
  ['brand-700', 'page', 'body', 'gradient-text fallback, light'],
  ['brand-300', 'page', 'large', 'gradient-text stop 0%, dark'],
  ['hype-400', 'page', 'large', 'gradient-text stop 55%, dark'],
  ['accent-400', 'page', 'large', 'gradient-text stop 100%, dark'],
  ['brand-300', 'sunken', 'large', 'gradient-text on sunken, stop 0%, dark'],
  ['hype-400', 'sunken', 'large', 'gradient-text on sunken, stop 55%, dark'],
  ['accent-400', 'sunken', 'large', 'gradient-text on sunken, stop 100%, dark'],

  // --- the top-fix rank chips, which are content, not decoration ---
  ['white', 'brand-600', 'body', 'top-fix rank digit, light'],
  ['brand-950', 'brand-400', 'body', 'top-fix rank digit, dark'],

  // --- secondary button hover, and the footer link ---
  ['brand-700', 'brand-50', 'body', 'secondary button hover, light'],
  ['brand-100', 'brand-950', 'body', 'secondary button hover, dark'],
  ['brand-600', 'page', 'body', 'footer link, light'],
  ['brand-300', 'page', 'body', 'footer link, dark'],

  // --- icon glyphs: 3:1, since each has a text label beside it or an
  //     `sr-only-live` one behind it ---
  ['white', 'success-600', 'large', 'white check on a green dot'],
  ['success-600', 'card', 'large', 'copied-state check icon, light'],
  ['success-400', 'card', 'large', 'copied-state check icon, dark'],
  ['white', 'brand-600', 'large', 'selected audience tile icon, light'],
  ['brand-950', 'brand-500', 'large', 'selected audience tile icon, dark'],

  // --- the focus ring, which must be visible on every surface ---
  ['brand-500', 'page', 'large', 'focus ring on the page'],
  ['brand-500', 'card', 'large', 'focus ring on a card'],
  ['brand-500', 'sunken', 'large', 'focus ring on a sunken panel'],

  /* --- Score ring and section-bar strokes, against the track behind them.
     Reported, not enforced, and that is a considered call rather than a dodge.

     WCAG 1.4.11 covers graphics "required to understand the content" and
     exempts pure decoration. These strokes are the latter: the SVG is
     `aria-hidden`, and the same number is on screen as text in the `text` half
     of the very same `scoreTone()` pair (audited above, at the strict 4.5:1),
     next to a letter grade, inside an `aria-live` region. Nothing is knowable
     only by telling amber from green.

     They cannot pass in light mode without becoming 700-level colours, because
     amber-500, green-500 and cyan-500 are all mid-luminance against a near-white
     track. That would make the ring muddy and would trade a real gain in
     vividness for no gain in information. Hence the deliberate stroke/text
     split documented in the header of tokens.css. --- */
  ['success-500', 'sunken', 'deco', 'ring stroke 90+ vs track'],
  ['accent-500', 'sunken', 'deco', 'ring stroke 75-89 vs track'],
  ['brand-500', 'sunken', 'deco', 'ring stroke 60-74 vs track'],
  ['important-500', 'sunken', 'deco', 'ring stroke 45-59 vs track'],
  ['critical-500', 'sunken', 'deco', 'ring stroke <45 vs track'],
];

const FLOOR = { body: 4.5, large: 3, deco: 0 };

let failures = 0;
for (const mode of ['light', 'dark']) {
  console.log(`\n=== ${mode.toUpperCase()} ===`);
  for (const [fg, bg, size, label] of PAIRS) {
    // Pairs whose label pins them to one mode are only checked in that mode.
    if (label.endsWith(', light') && mode === 'dark') continue;
    if (label.endsWith(', dark') && mode === 'light') continue;

    const value = ratio(resolve(fg, mode), resolve(bg, mode));
    const floor = FLOOR[size];
    const ok = value >= floor;
    if (!ok) failures += 1;
    const verdict = size === 'deco' ? 'deco' : ok ? 'PASS' : 'FAIL';
    const needs = size === 'deco' ? 'exempt ' : `needs ${floor}`;
    console.log(
      `${verdict}  ${value.toFixed(2).padStart(5)}:1  (${needs})  ${label}  [${fg} on ${bg}]`
    );
  }
}

console.log(
  `\n${failures === 0 ? 'All enforced pairs clear their threshold.' : `${failures} FAILING PAIR(S).`}`
);
process.exitCode = failures === 0 ? 0 : 1;
