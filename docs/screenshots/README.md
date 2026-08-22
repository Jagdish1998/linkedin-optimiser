# Screenshots

The four images the [main README](../../README.md) shows.

| File         | State                                                       |
| ------------ | ----------------------------------------------------------- |
| `hero.png`   | The landing page, before anything is typed                  |
| `report.png` | A scored report for a mid-strength profile, job-seeker mode |
| `dark.png`   | The same report with the OS set to dark                     |
| `import.png` | The PDF import dialog                                       |

## Regenerating them

```bash
npm run dev
```

Then, in a second terminal:

```bash
npm run screenshots
```

That is it — no extra dependency to install. [`scripts/screenshots.mjs`](../../scripts/screenshots.mjs)
drives a headless Chrome (or Edge) over the DevTools Protocol using only Node
built-ins, so there is no 150 MB browser download in the lockfile for four PNGs.

If the browser is somewhere unusual, point the script at it:

```bash
CHROME_PATH="/path/to/chrome" npm run screenshots
```

`SCREENSHOT_URL` (default `http://localhost:5173`) and `SCREENSHOT_CDP_PORT`
(default `9333`) are the other two knobs.

## Why they are real renders

Every state is reached the way a visitor reaches it — the saved draft is seeded
into `localStorage`, the colour scheme is emulated at the OS level, the import
dialog is opened by clicking the button. Nothing is mocked and nothing is
retouched, which means a screenshot that looks wrong is telling you the app is
wrong. Both of the CSS bugs these images have caught so far were found exactly
that way.

Shots are taken at 1440×900 at 1× with `prefers-reduced-motion: reduce`, so the
score ring is captured at its final angle rather than mid-sweep. Committing the
PNGs is deliberate: a README that renders on a fresh clone and on npmjs.com
beats one that depends on a build step nobody runs.

## The self-check

Before each capture the script asserts the page is actually in the state the shot
claims: the app mounted, and the selected audience tile is the one that was
seeded. If either is wrong the run fails instead of writing the file.

This is not belt-and-braces. The draft has to be seeded _before_ the app's first
line runs, because `App` writes the audience mode to `localStorage` in a mount
effect — seed it after the load event and the default overwrites yours before
anything reads it back. That bug shipped a `report.png` labelled "job seeker"
with **Student** selected, and it was invisible: the file was written and the
script exited `0`. The assertion is what turns that class of mistake from a
plausible-looking lie into a failed run.
