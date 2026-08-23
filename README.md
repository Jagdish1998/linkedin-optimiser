# LinkedIn Optimiser

Score your LinkedIn profile against 39 readable rules and get copy-ready fixes.
Free, open source, no account, and **everything runs in your browser** — nothing
you paste is ever uploaded.

Built for students and new grads who cannot pay a "career coach" £200 to be told
their headline is too short.

[![CI](https://github.com/Jagdish1998/linkedin-optimiser/actions/workflows/ci.yml/badge.svg)](https://github.com/Jagdish1998/linkedin-optimiser/actions/workflows/ci.yml)
[![Deploy](https://github.com/Jagdish1998/linkedin-optimiser/actions/workflows/deploy-gh-pages.yml/badge.svg)](https://github.com/Jagdish1998/linkedin-optimiser/actions/workflows/deploy-gh-pages.yml)
[![License: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

## Screenshots

|                          Empty state                          |                         A scored profile                         |
| :-----------------------------------------------------------: | :--------------------------------------------------------------: |
| [![The landing page](docs/screenshots/hero.png)][screenshots] |  [![A scored report](docs/screenshots/report.png)][screenshots]  |
|                        **Dark theme**                         |                          **PDF import**                          |
|  [![The dark theme](docs/screenshots/dark.png)][screenshots]  | [![The import dialog](docs/screenshots/import.png)][screenshots] |

[screenshots]: docs/screenshots/

## What it does

You paste your profile in — or import LinkedIn's own PDF export — and it returns:

- **A score out of 100 and a letter grade**, weighted by who the profile is for.
  A student and a hiring manager are not judged on the same things, so the
  audience you pick reweights the whole rubric rather than just the wording.
- **Every problem it found**, worst first, each one saying _why_ it costs you
  something and _what_ to do instead. A finding without a fix is a complaint.
- **The three highest-leverage fixes**, so you know where to start.
- **Keyword coverage** against 24 role tracks — the terms recruiters actually
  search for in your field, split into "already there" and "missing".
- **Rewrite scaffolds** for your headline and About, with one-click copy.
- **Markdown / JSON export** and a share link, both generated locally.

### What it deliberately does not do

- **It does not invent facts.** Rewrites are scaffolds. Anything the engine
  cannot read off your profile stays a visible `[placeholder]` for you to fill
  in. Handing you "increased revenue by 30%" would write you a lie to take into
  an interview.
- **It does not scrape LinkedIn.** That breaks their Terms of Service and gets
  accounts banned. Input is paste and PDF, which is why there is no "enter your
  profile URL" box.
- **It does not send your profile anywhere.** No analytics, no API calls, no
  account. Your draft is saved to `localStorage` in this one browser, and
  "Clear my data" deletes it.

## Quick start

You need [Node.js](https://nodejs.org) 20.19 or newer (`.nvmrc` pins 22).

```bash
git clone https://github.com/Jagdish1998/linkedin-optimiser.git
cd linkedin-optimiser
npm install
npm run dev
```

Open <http://localhost:5173>. That is the whole setup: no API keys, no database,
no `.env`, no backend.

### Commands

| Command                 | What it does                                                           |
| ----------------------- | ---------------------------------------------------------------------- |
| `npm run dev`           | Dev server with hot reload on port 5173.                               |
| `npm run build`         | Typecheck, then production build into `dist/`.                         |
| `npm run preview`       | Serve the built `dist/` locally.                                       |
| `npm test`              | Run the suite once (431 tests).                                        |
| `npm run test:watch`    | Re-run affected tests as you type.                                     |
| `npm run test:coverage` | Suite plus a coverage report in `coverage/`.                           |
| `npm run lint`          | ESLint. `lint:fix` fixes what it can.                                  |
| `npm run typecheck`     | TypeScript, both projects, no emit.                                    |
| `npm run format`        | Prettier, write. `format:check` verifies only.                         |
| `npm run dev:server`    | The **optional** OAuth backend. You almost certainly do not want this. |
| `npm run dev:full`      | Frontend and optional backend together.                                |

CI runs `lint`, `format:check`, `typecheck`, `test:coverage`, and a production
build on Node 20 and 22.

## How it works

There is no AI and no black box — it is a registry of small, readable rules:

```
ProfileInput + AudienceMode
        │
        ├─► analyzeKeywords()  ──► coverage against the target role
        │
        └─► RULES.filter(appliesTo).map(rule.evaluate)
                    │
                    ├─► per-section weighted mean ──► section scores
                    ├─► findings, sorted worst-first ──► "start here" + full list
                    └─► rewrite scaffolds
                                │
                                ▼
                            Report (score, grade, findings, rewrites)
```

The engine lives in [`src/core/`](src/core/) and is plain TypeScript with **no
React and no DOM** — no `window`, no `fetch`, not even `Date.now()`. That one
constraint is enforced by ESLint, and it is why the engine has 431 tests that run
in milliseconds and why the same profile always produces the same score.

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — the full tour of the codebase.
- [`docs/ADDING_A_RULE.md`](docs/ADDING_A_RULE.md) — add a rule in two files.

## Deployment

### Frontend → GitHub Pages (all you need)

1. Fork or push this repo to GitHub.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main`. [`deploy-gh-pages.yml`](.github/workflows/deploy-gh-pages.yml)
   builds and publishes it.

The workflow passes `VITE_BASE_URL=/<your-repo-name>/` to the build, so a fork
deploys correctly with nothing to edit. If you build by hand for a project page,
pass it yourself or every asset 404s:

```bash
VITE_BASE_URL="/linkedin-optimiser/" npm run build
```

That is the entire deployment. The app is fully functional as static files.

### Optional: LinkedIn sign-in

The app never needs a server. [`server/`](server/) exists to demonstrate a
correct LinkedIn OpenID Connect flow, and it is honest about its limits:
**LinkedIn's OIDC scopes return your name, email, and photo — never your
headline or About.** Signing in cannot fill the form in for you. If that sounds
like no benefit, skip this section; the "Sign in with LinkedIn" button is only
rendered when a configured backend answers.

Local setup:

1. Create an app at <https://www.linkedin.com/developers/apps> and request the
   **Sign In with LinkedIn using OpenID Connect** product.
2. Add `http://localhost:4000/api/auth/linkedin/callback` as an authorised
   redirect URL.
3. `cp .env.example .env` and fill in the three LinkedIn values.
4. `npm run dev:full` — Vite proxies `/api` to the backend on port 4000.

An unconfigured server is a supported state, not an error: it boots, reports
`oauthEnabled: false` from `/api/config`, and the frontend simply hides the
button.

#### Backend → Render

[`render.yaml`](render.yaml) is a working blueprint. Render sets `PORT` and
generates `SESSION_SECRET` itself; the four LinkedIn/frontend values are marked
`sync: false`, so you paste them into the dashboard rather than committing them.

Then set, on the LinkedIn app and on Render respectively:

- redirect URL → `https://<your-service>.onrender.com/api/auth/linkedin/callback`
- `FRONTEND_URL` → `https://<you>.github.io/<repo>` (the CORS allow-list, so it
  must match exactly)

Finally, rebuild the frontend with `VITE_API_URL=https://<your-service>.onrender.com`
so it knows where to look. Health check: `GET /healthz`.

### No database

There is nothing to store. Analysis is stateless and client-side; the optional
backend keeps its CSRF state in a signed cookie, not a session store.

## Configuration

Everything is optional. See [`.env.example`](.env.example) for the annotated
list.

| Variable                         | Used by | Purpose                                                                |
| -------------------------------- | ------- | ---------------------------------------------------------------------- |
| `VITE_BASE_URL`                  | build   | Public base path, e.g. `/linkedin-optimiser/`. Set by CI.              |
| `VITE_API_URL`                   | build   | Base URL of the optional backend. Unset = same origin.                 |
| `VITE_REPO_URL`                  | build   | Overrides the GitHub link in the nav and footer.                       |
| `LINKEDIN_CLIENT_ID` / `_SECRET` | server  | OAuth credentials.                                                     |
| `LINKEDIN_REDIRECT_URI`          | server  | Must match the LinkedIn app exactly.                                   |
| `FRONTEND_URL`                   | server  | Where to redirect after sign-in, and the CORS allow-list.              |
| `SESSION_SECRET`                 | server  | Signs the OAuth state cookie. Derived from the client secret if unset. |
| `PORT`                           | server  | Defaults to 4000.                                                      |

## Privacy

- Analysis, PDF parsing, export, and share links are **all** computed in the tab.
- Your draft is written to `localStorage` under `linkedin-optimiser:*`, only in
  the browser you typed it in. "Clear my data" removes every key.
- Share links encode the profile in the URL **fragment**, which browsers never
  send to a server — so it stays out of access logs and `Referer` headers.
  Anyone holding the link can still read it, and the UI says so.
- The optional backend stores nothing. It sets one short-lived, signed,
  `httpOnly` state cookie for CSRF protection and reads it back once.
- There are no third-party requests at all — no analytics, no CDN. The two
  webfonts are served from this origin for that reason: a `fonts.googleapis.com`
  stylesheet would hand Google the referring page and your IP on every load,
  which is a leak in exactly the claim above.

## Contributing

Yes please — especially if this would be your first pull request. Adding a rule
is a two-file change with a walkthrough written for exactly that situation.

- [`CONTRIBUTING.md`](CONTRIBUTING.md) — setup, standards, PR checklist.
- [`docs/ADDING_A_RULE.md`](docs/ADDING_A_RULE.md) — the 15-minute first PR.
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) — how we treat each other here.
- [`SECURITY.md`](SECURITY.md) — report a vulnerability privately, not in an issue.

The most valuable contributions are not code: role keyword tracks outside
software, and rewriting a `why` or a `fix` that reads as vague or condescending.

## Licence

[MIT](LICENSE). Not affiliated with, endorsed by, or connected to LinkedIn
Corporation.

The two webfonts in `src/assets/fonts/` are the exception: **Inter** (Copyright
2016 The Inter Project Authors) and **Space Grotesk** (Copyright 2020 The Space
Grotesk Project Authors), both under the [SIL Open Font
License 1.1](src/assets/fonts/OFL.txt). They are self-hosted rather than loaded
from a CDN so that no third party sees a request on every page load — see
[Privacy](#privacy). The OFL covers the font files only, not anything you build
with them.
