/**
 * Throwaway smoke probe for the redesign. Not part of the build — run it by hand
 * against a *built* app:
 *
 *   npm run build
 *   npx vite preview --port 4173     # in one terminal
 *   node scripts/smoke-probe.mjs     # in another
 *
 * It drives headless Chrome over the DevTools Protocol with Node built-ins only,
 * the same way `scripts/screenshots.mjs` does. What it checks is the handful of
 * things the redesign added that a jsdom test cannot see, because they depend on
 * a real browser: whether the declared favicon actually resolves, whether the
 * theme class reaches `<html>`, and whether the score count-up is really tweening
 * frame by frame rather than snapping — including that it correctly *stops*
 * tweening under `prefers-reduced-motion`.
 *
 * Environment:
 *   PROBE_URL       where the built app is served (default http://localhost:4173)
 *   CHROME_PATH     browser binary, if it is not in one of the usual places
 *   PROBE_CDP_PORT  debugging port (default 9334 — one above the screenshot one,
 *                   so both can be running at the same time)
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE_URL = (process.env.PROBE_URL ?? 'http://localhost:4173').replace(/\/$/, '');
const CDP_PORT = Number(process.env.PROBE_CDP_PORT ?? 9334);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

/** Mirrors `STORAGE_KEYS` in src/lib/storage.ts. */
const PROFILE_KEY = 'linkedin-optimiser:profile';
const MODE_KEY = 'linkedin-optimiser:mode';

/**
 * A mid-strength profile, so a report renders and there is a score to watch.
 * `hasFeatured: false` is load-bearing: ticking that box is how the probe moves
 * the score, and it can only move if it starts unticked.
 */
const PROFILE = {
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
      ].join('\n'),
    },
  ],
  skills: ['SQL', 'Power BI', 'Excel', 'Python', 'dashboard', 'reporting'],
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

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const results = [];
const record = (ok, name, detail) => {
  results.push({ ok, name, detail });
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

function findBrowser() {
  const found = CHROME_CANDIDATES.find((path) => path && existsSync(path));
  if (found) return found;
  throw new Error('No Chrome or Edge found. Set CHROME_PATH and run this again.');
}

async function assertServerIsUp() {
  try {
    const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    // A dev server would serve /src/main.tsx unbundled. This probe is about the
    // built output — the favicon copy and the base-relative href only exist there.
    if (html.includes('/src/main.tsx')) {
      throw new Error(`${BASE_URL} is serving the dev server, not dist/. Use \`vite preview\`.`);
    }
  } catch (error) {
    throw new Error(
      `Nothing usable at ${BASE_URL} (${error.message}). Run \`npx vite preview --port 4173\`.`,
      { cause: error }
    );
  }
}

async function waitForPageTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const page = (await response.json()).find(
        (target) => target.type === 'page' && target.webSocketDebuggerUrl
      );
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not listening yet */
    }
    await sleep(250);
  }
  throw new Error('The browser never opened its debugging port.');
}

/** Minimal CDP client. Like the one in screenshots.mjs, plus a persistent `on`. */
function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const handlers = new Map();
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
    handlers.get(message.method)?.forEach((handler) => handler(message.params));
    for (const waiter of [...waiters]) {
      if (waiter.method !== message.method) continue;
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve(message.params);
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
    on(method, handler) {
      if (!handlers.has(method)) handlers.set(method, []);
      handlers.get(method).push(handler);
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

/** Evaluates an expression and returns the parsed JSON it produced. */
async function evaluate(page, expression, awaitPromise = false) {
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(`in-page error: ${exceptionDetails.exception?.description ?? 'unknown'}`);
  }
  return result.value;
}

/**
 * Installs an in-page sampler that records the rendered score once per animation
 * frame, then returns every value it saw.
 *
 * Sampled inside the page rather than by polling over CDP, because the thing
 * being measured is per-frame: a round trip per sample would alias a 650 ms tween
 * down to a handful of readings and could not tell a tween from a jump.
 */
async function sampleScoreWhile(page, action, windowMs) {
  await evaluate(
    page,
    `(() => {
      const node = document.querySelector('.text-6xl.tabular-nums');
      if (!node) throw new Error('no score number on the page');
      window.__samples = [node.textContent.trim()];
      const started = performance.now();
      const tick = () => {
        const value = node.textContent.trim();
        if (value !== window.__samples.at(-1)) window.__samples.push(value);
        if (performance.now() - started < ${windowMs}) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return true;
    })()`
  );

  await action();
  await sleep(windowMs + 200);
  return evaluate(page, 'JSON.stringify(window.__samples)').then(JSON.parse);
}

/**
 * The score ring's progress arc.
 *
 * Scoped to `svg.ring-glow` rather than indexed off the document, because
 * `querySelectorAll('circle')[1]` — which is what `ScoreRing.test.tsx` uses — only
 * finds the arc when the component is rendered in isolation. On the real page the
 * lucide icons contribute `<circle>` elements of their own, so a bare index picks
 * up an icon and every assertion about it passes vacuously.
 */
const ARC = "document.querySelector('svg.ring-glow')?.querySelectorAll('circle')[1]";

/** The rendered score, the announced score, and the arc's dash offset. */
const readState = (page) =>
  evaluate(
    page,
    `JSON.stringify({
      shown: document.querySelector('.text-6xl.tabular-nums')?.textContent.trim() ?? null,
      announced: [...document.querySelectorAll('[aria-live="polite"] p')]
        .map((p) => p.textContent.trim()).find((text) => /\\/100$/.test(text)) ?? null,
      offset: ${ARC}?.getAttribute('stroke-dashoffset') ?? null,
      dark: document.documentElement.classList.contains('dark'),
      colorScheme: document.documentElement.style.colorScheme || null,
    })`
  ).then(JSON.parse);

/**
 * Empties the About field, and reports whether it landed.
 *
 * About is the heaviest single section, so clearing it drops the score by enough
 * points for a tween to be distinguishable from a jump. A one-point change is not:
 * `Math.round` over a delta of 1 can only ever emit the two endpoints, so a
 * smaller edit would make the count-up look broken when it is working.
 */
const clearAbout = (page) =>
  evaluate(
    page,
    `(() => {
      const box = document.querySelector('#section-about textarea');
      if (!box) return 'no About textarea found';
      if (box.value.length === 0) return 'the About field was already empty';
      // React tracks the last value it wrote on the node itself, so a plain
      // \`box.value = ''\` is swallowed as a no-op. Going through the prototype
      // setter and then dispatching \`input\` is what a real keystroke looks like
      // from React's side.
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, '');
      box.dispatchEvent(new Event('input', { bubbles: true }));
      return 'ok';
    })()`
  );

async function main() {
  await assertServerIsUp();

  const browser = findBrowser();
  const userDataDir = await mkdtemp(join(tmpdir(), 'linkedin-optimiser-probe-'));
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

  // Collected across the whole run and asserted at the end.
  const consoleErrors = [];
  const exceptions = [];
  const networkErrors = [];

  try {
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    await page.send('Log.enable');
    await page.send('Network.enable');

    page.on('Runtime.consoleAPICalled', ({ type, args }) => {
      if (type !== 'error' && type !== 'assert') return;
      consoleErrors.push(args.map((arg) => arg.value ?? arg.description ?? '?').join(' '));
    });
    page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
      exceptions.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
    });
    // `Network.loadingFailed` carries only a requestId, so the URL has to be
    // remembered from the request side. Without this an aborted fetch is
    // unattributable, and "one request failed" cannot be triaged into
    // "expected" or "broken".
    const urlById = new Map();
    page.on('Network.requestWillBeSent', ({ requestId, request }) => {
      urlById.set(requestId, request.url);
    });
    page.on('Network.responseReceived', ({ response }) => {
      if (response.status >= 400) networkErrors.push(`${response.status} ${response.url}`);
    });
    page.on('Network.loadingFailed', ({ requestId, errorText }) => {
      networkErrors.push(`${errorText} ${urlById.get(requestId) ?? '(unknown url)'}`);
    });

    await page.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // ---------------------------------------------------------- pass 1: motion --
    console.log('\n--- light, motion allowed ---');
    await page.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'light' },
        { name: 'prefers-reduced-motion', value: 'no-preference' },
      ],
    });
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try {
        localStorage.setItem(${JSON.stringify(PROFILE_KEY)}, ${JSON.stringify(JSON.stringify(PROFILE))});
        localStorage.setItem(${JSON.stringify(MODE_KEY)}, ${JSON.stringify(JSON.stringify('student'))});
      } catch { /* opaque origin */ }`,
    });

    const loaded = page.once('Page.loadEventFired');
    await page.send('Page.navigate', { url: BASE_URL });
    await loaded;
    await evaluate(page, 'document.fonts.ready', true);
    await sleep(900);

    record(
      await evaluate(page, '(document.getElementById("root")?.childElementCount ?? 0) > 0'),
      'the app mounts'
    );

    // --- favicon: the exact URL the browser resolves from the declared link ---
    const favicon = await evaluate(
      page,
      `(async () => {
        const link = document.querySelector('link[rel="icon"]');
        if (!link) return JSON.stringify({ error: 'no <link rel="icon"> in the document' });
        const response = await fetch(link.href);
        const body = await response.text();

        // An SVG is XML, so "starts with <svg" and "is a valid icon" are very
        // different claims. This file shipped once with a double hyphen inside a
        // comment — well-formedness error, browser rendered nothing, and a
        // status-plus-MIME check called it fine. Hence both of the below.
        const parsed = new DOMParser().parseFromString(body, 'image/svg+xml');
        const parseError = parsed.querySelector('parsererror');

        // And the end of the chain: can the browser actually decode it into an
        // image? This is the assertion that speaks for what a tab really shows.
        const decoded = await new Promise((resolve) => {
          const probe = new Image();
          probe.onload = () => resolve(true);
          probe.onerror = () => resolve(false);
          probe.src = link.href;
        });

        return JSON.stringify({
          href: link.getAttribute('href'),
          resolved: link.href,
          status: response.status,
          type: response.headers.get('content-type'),
          svg: body.trimStart().startsWith('<svg'),
          bytes: body.length,
          wellFormed: !parseError,
          parseError: parseError ? parseError.textContent.replace(/\\s+/g, ' ').trim() : null,
          decoded,
        });
      })()`,
      true
    ).then(JSON.parse);

    record(favicon.status === 200, 'the declared favicon returns 200', `${favicon.status}`);
    record(
      favicon.type?.includes('image/svg+xml') && favicon.svg,
      'it is served as SVG',
      `${favicon.type}, ${favicon.bytes} bytes`
    );
    record(
      favicon.wellFormed,
      'it is well-formed XML',
      favicon.parseError ?? 'parses with no error'
    );
    record(favicon.decoded, 'the browser decodes it into an image');
    record(
      favicon.href === './favicon.svg',
      'the href is base-relative',
      `${favicon.href} → ${favicon.resolved}`
    );

    // --- the count-up, with motion allowed ---
    const before = await readState(page);
    record(before.shown !== null, 'a score is rendered', `${before.shown} · ${before.announced}`);
    record(
      before.shown === before.announced?.match(/(\d+)\/100/)?.[1],
      'first paint already shows the settled score',
      'no mount animation to break a synchronous read'
    );

    let clicked = null;
    // 300 ms debounce before the score moves, then a 650 ms tween.
    const moving = await sampleScoreWhile(
      page,
      async () => {
        clicked = await clearAbout(page);
      },
      1400
    );
    record(clicked === 'ok', 'the About field is editable', clicked);

    const after = await readState(page);
    const delta = Math.abs(Number(after.shown) - Number(before.shown));
    record(delta >= 5, 'clearing About moves the score', `${before.shown} → ${after.shown}`);
    record(
      moving.length >= 4,
      'the number counts frame by frame',
      `${moving.length} steps across ${delta} points: ${moving.join(' → ')}`
    );
    record(
      after.shown === after.announced?.match(/(\d+)\/100/)?.[1],
      'the tween lands exactly on the announced score',
      `${after.shown} · ${after.announced}`
    );
    record(
      Number(after.offset) > Number(before.offset),
      'the ring arc retreats with the score',
      `dashoffset ${Number(before.offset).toFixed(1)} → ${Number(after.offset).toFixed(1)}`
    );

    // --- the theme toggle, which is the one thing that must reach <html> ---
    record(!before.dark, 'light mode starts without the .dark class');
    let theme = null;
    for (let click = 0; click < 3; click += 1) {
      theme = await evaluate(
        page,
        `(() => {
          const button = [...document.querySelectorAll('button')]
            .find((node) => node.title?.startsWith('Theme:'));
          if (!button) return 'no theme toggle found';
          button.click();
          return button.title;
        })()`
      );
      await sleep(150);
      if ((await readState(page)).dark) break;
    }
    const dark = await readState(page);
    record(dark.dark, 'the toggle puts .dark on <html>', theme);
    record(
      dark.colorScheme === 'dark',
      'and sets documentElement.style.colorScheme',
      `${dark.colorScheme}`
    );
    // Form controls and scrollbars follow `color-scheme`, so a mismatch here is a
    // real bug even though the page looks right.
    record(
      await evaluate(page, `getComputedStyle(document.body).backgroundColor === 'rgb(8, 8, 15)'`),
      'the dark page background is the ink-950 token',
      'rgb(8, 8, 15)'
    );

    // ------------------------------------------------- pass 2: reduced motion --
    console.log('\n--- reduced motion ---');
    await page.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'light' },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    });
    const reloaded = page.once('Page.loadEventFired');
    await page.send('Page.navigate', { url: BASE_URL });
    await reloaded;
    await evaluate(page, 'document.fonts.ready', true);
    await sleep(900);

    const quietBefore = await readState(page);
    let quietClicked = null;
    const quiet = await sampleScoreWhile(
      page,
      async () => {
        quietClicked = await clearAbout(page);
      },
      1400
    );
    const quietAfter = await readState(page);

    record(quietClicked === 'ok', 'the About field is editable', quietClicked);
    record(
      quietAfter.shown !== quietBefore.shown,
      'the score still updates',
      `${quietBefore.shown} → ${quietAfter.shown}`
    );
    // Two values: the old score and the new one. Anything more means the tween
    // ran anyway and the reduced-motion branch is not short-circuiting.
    record(
      quiet.length === 2,
      'the count-up short-circuits to a single step',
      `${quiet.length} value(s): ${quiet.join(' → ')}`
    );
    record(
      await evaluate(
        page,
        `matchMedia('(prefers-reduced-motion: reduce)').matches &&
         getComputedStyle(${ARC}).transitionDuration
           .split(',').every((d) => parseFloat(d) <= 0.01)`
      ),
      'and the CSS rule flattens the arc transition',
      'transition-duration ≈ 0s'
    );

    // ------------------------------------------------------------- page health --
    console.log('\n--- page health ---');
    record(exceptions.length === 0, 'no uncaught exceptions', exceptions.join(' | ') || 'none');
    record(consoleErrors.length === 0, 'no console errors', consoleErrors.join(' | ') || 'none');

    // `/api/config` has no backend behind it here, so it fails by design — 502
    // through the preview proxy locally, 404 on GitHub Pages. `src/lib/api.ts`
    // treats either as "no backend" and leaves the sign-in affordance hidden, so
    // this is expected rather than a fault. Reported, never failed.
    const byDesign = networkErrors.filter((entry) => entry.includes('/api/config'));
    const unexpected = networkErrors.filter((entry) => !entry.includes('/api/config'));
    record(
      unexpected.length === 0,
      'no unexpected failed requests',
      unexpected.join(' | ') || 'none'
    );
    if (byDesign.length > 0) {
      console.log(`  · expected, by design: ${[...new Set(byDesign)].join(' | ')}`);
    }
  } finally {
    page.close();
    child.kill();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }

  const failed = results.filter((entry) => !entry.ok);
  console.log(
    `\n${failed.length === 0 ? `All ${results.length} checks passed.` : `${failed.length} of ${results.length} checks FAILED.`}`
  );
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(`\nProbe failed: ${error.message}\n`);
  process.exitCode = 1;
});
