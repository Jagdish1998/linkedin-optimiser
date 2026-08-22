/**
 * Regenerates the README screenshots.
 *
 * Drives a headless Chrome over the DevTools Protocol using nothing but Node
 * built-ins — no Playwright, no Puppeteer, no 150 MB browser download in the
 * lockfile for four PNGs. Node 22 ships a global `WebSocket`, which is the only
 * thing that made a dependency necessary before.
 *
 * Usage:
 *   npm run dev            # in one terminal
 *   npm run screenshots    # in another
 *
 * Every shot is a real render of the real app. The states are reached the way a
 * visitor reaches them — seeding the saved draft, emulating the OS colour
 * scheme, clicking the import button — rather than by mocking anything, so a
 * screenshot that looks wrong means the app is wrong.
 *
 * Environment:
 *   SCREENSHOT_URL       where the app is served (default http://localhost:5173)
 *   CHROME_PATH          browser binary, if it is not in one of the usual places
 *   SCREENSHOT_CDP_PORT  debugging port (default 9333)
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'docs', 'screenshots');

const BASE_URL = (process.env.SCREENSHOT_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const CDP_PORT = Number(process.env.SCREENSHOT_CDP_PORT ?? 9333);

/** 1x rather than 2x: a README thumbnail does not need 4 MB of pixels. */
const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 1 };

/** Mirrors `STORAGE_KEYS.profile` in src/lib/storage.ts. */
const PROFILE_KEY = 'linkedin-optimiser:profile';
const MODE_KEY = 'linkedin-optimiser:mode';

/**
 * The profile shown in the "scored report" shots.
 *
 * Deliberately mid-strength — the point of the picture is the findings list, and
 * a perfect profile would have nothing in it. Invented person, invented numbers.
 */
const DEMO_PROFILE = {
  headline: 'Data Analyst | SQL & Power BI | Helping retail teams act on their numbers',
  about: [
    'I turn messy retail data into decisions people actually make.',
    '',
    'Over the last two years I have built the reporting for a 40-store chain, cutting the weekly close from 3 days to 4 hours.',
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

const SHOTS = [
  { file: 'hero.png', what: 'the landing page' },
  { file: 'report.png', what: 'a scored report', profile: DEMO_PROFILE, mode: 'jobSeeker' },
  {
    file: 'dark.png',
    what: 'the dark theme',
    profile: DEMO_PROFILE,
    mode: 'professional',
    colorScheme: 'dark',
  },
  { file: 'import.png', what: 'the import dialog', click: 'Import LinkedIn PDF' },
];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Mirrors `AUDIENCE_MODES` in src/core/types.ts — the DOM order of the tiles. */
const MODE_ORDER = ['student', 'jobSeeker', 'professional', 'recruiter'];

/**
 * The localStorage writes for one shot, as a script to run *before* the page's
 * own scripts.
 *
 * Seeding after the load event does not work, and fails quietly. `App` writes
 * the audience mode to localStorage in a mount effect, so a value seeded once the
 * page is up gets overwritten with the default (`student`) before anything reads
 * it back — which produced a "job seeker" screenshot with Student selected.
 */
function seedSource(shot) {
  const writes = shot.profile
    ? `localStorage.setItem(${JSON.stringify(PROFILE_KEY)}, ${JSON.stringify(
        JSON.stringify(shot.profile)
      )});
       localStorage.setItem(${JSON.stringify(MODE_KEY)}, ${JSON.stringify(
         JSON.stringify(shot.mode ?? 'jobSeeker')
       )});`
    : '';
  return `try {
    localStorage.removeItem(${JSON.stringify(PROFILE_KEY)});
    localStorage.removeItem(${JSON.stringify(MODE_KEY)});
    ${writes}
  } catch {
    /* opaque origin (about:blank) — nothing to seed */
  }`;
}

function findBrowser() {
  const found = CHROME_CANDIDATES.find((path) => path && existsSync(path));
  if (found) return found;
  throw new Error(
    'No Chrome or Edge found. Set CHROME_PATH to the browser binary and run this again.'
  );
}

async function assertServerIsUp() {
  try {
    const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    throw new Error(
      `Nothing is serving ${BASE_URL} (${error.message}). Start it with \`npm run dev\`, ` +
        'or point SCREENSHOT_URL somewhere else.',
      { cause: error }
    );
  }
}

/** Waits for the browser to open its debugging port, then returns the page socket URL. */
async function waitForPageTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not listening yet */
    }
    await sleep(250);
  }
  throw new Error('The browser never opened its debugging port.');
}

/**
 * A very small CDP client: send a command, await its reply; await a named event.
 * Enough for four screenshots, and nothing more.
 */
function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const waiters = [];
  let nextId = 1;

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const settle = pending.get(message.id);
      if (!settle) return;
      pending.delete(message.id);
      if (message.error) settle.reject(new Error(`${message.error.message} (CDP)`));
      else settle.resolve(message.result);
      return;
    }
    for (const waiter of [...waiters]) {
      if (waiter.method === message.method) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(message.params);
      }
    }
  });

  const open = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Could not open the CDP socket.')), {
      once: true,
    });
  });

  return {
    ready: open,
    send(method, params = {}) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    once(method, timeoutMs = 15000) {
      return new Promise((resolve, reject) => {
        const waiter = { method, resolve };
        waiters.push(waiter);
        setTimeout(() => {
          if (!waiters.includes(waiter)) return;
          waiters.splice(waiters.indexOf(waiter), 1);
          reject(new Error(`Timed out waiting for ${method}.`));
        }, timeoutMs);
      });
    },
    close() {
      socket.close();
    },
  };
}

/**
 * Fails the run if the page is not in the state the shot claims to show.
 *
 * Worth the twenty lines: a screenshot of the wrong state is not a broken build,
 * it is a plausible-looking picture that ships and lies. The seeding race above
 * produced exactly that, and nothing caught it — the file was written, the script
 * exited 0, and only reading the pixels revealed the wrong mode was selected.
 */
async function assertShotIsWhatItClaims(page, shot) {
  const expected = shot.profile ? MODE_ORDER.indexOf(shot.mode ?? 'jobSeeker') : -1;
  const { result } = await page.send('Runtime.evaluate', {
    expression: `(() => {
      const tiles = [...document.querySelectorAll('[role=radio]')];
      return JSON.stringify({
        mounted: (document.getElementById('root')?.childElementCount ?? 0) > 0,
        tiles: tiles.length,
        checked: tiles.findIndex((tile) => tile.getAttribute('aria-checked') === 'true'),
      });
    })()`,
  });

  const state = JSON.parse(result.value);
  if (!state.mounted)
    throw new Error(`${shot.file}: the app did not mount — nothing to photograph.`);
  if (expected === -1) return;
  if (state.tiles !== MODE_ORDER.length) {
    throw new Error(
      `${shot.file}: expected ${MODE_ORDER.length} audience tiles, found ${state.tiles}. ` +
        'If AUDIENCE_MODES changed, update MODE_ORDER in this script.'
    );
  }
  if (state.checked !== expected) {
    throw new Error(
      `${shot.file}: seeded mode "${shot.mode ?? 'jobSeeker'}" (tile ${expected + 1}) but tile ` +
        `${state.checked + 1} is selected. The saved draft is not reaching the app.`
    );
  }
}

async function main() {
  await assertServerIsUp();
  await mkdir(OUT_DIR, { recursive: true });

  const browser = findBrowser();
  const userDataDir = await mkdtemp(join(tmpdir(), 'linkedin-optimiser-shots-'));
  const child = spawn(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  const page = connect(await waitForPageTarget());
  await page.ready;

  try {
    await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, mobile: false });

    let seedScriptId = null;

    for (const shot of SHOTS) {
      // Emulated before navigating, so the theme is right on the first paint
      // rather than flashing light and settling. Reduced motion pins the score
      // ring at its final angle instead of catching it mid-sweep.
      await page.send('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-color-scheme', value: shot.colorScheme ?? 'light' },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ],
      });

      // Cleared and re-installed per shot, and always while parked on
      // about:blank, so the previous shot's draft cannot leak into this one.
      if (seedScriptId !== null) {
        await page.send('Page.removeScriptToEvaluateOnNewDocument', {
          identifier: seedScriptId,
        });
      }
      await page.send('Page.navigate', { url: 'about:blank' });
      ({ identifier: seedScriptId } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: seedSource(shot),
      }));

      const loaded = page.once('Page.loadEventFired');
      await page.send('Page.navigate', { url: BASE_URL });
      await loaded;

      // Fonts, the debounced first analysis, and Tailwind's transitions.
      await page.send('Runtime.evaluate', {
        expression: 'document.fonts.ready',
        awaitPromise: true,
      });
      await sleep(900);

      await assertShotIsWhatItClaims(page, shot);

      if (shot.click) {
        const { result } = await page.send('Runtime.evaluate', {
          expression: `(() => {
            const button = [...document.querySelectorAll('button')]
              .find((node) => node.textContent.trim() === ${JSON.stringify(shot.click)});
            if (!button) return false;
            button.click();
            return true;
          })()`,
        });
        if (result.value !== true) throw new Error(`No "${shot.click}" button to click.`);
        await sleep(500);
      }

      const { data } = await page.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: false,
      });
      const file = join(OUT_DIR, shot.file);
      await writeFile(file, Buffer.from(data, 'base64'));
      console.log(`  ✓ docs/screenshots/${shot.file} — ${shot.what}`);
    }
  } finally {
    page.close();
    child.kill();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error) => {
  console.error(`\nScreenshots failed: ${error.message}\n`);
  process.exitCode = 1;
});
