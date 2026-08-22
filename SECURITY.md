# Security Policy

## Reporting a vulnerability

**Please do not open a public issue.** Issues here are world-readable, and a
report often has to include a reproduction.

Report it privately through GitHub:

1. Go to the [Security tab](https://github.com/Jagdish1998/linkedin-optimiser/security/advisories/new).
2. Click **Report a vulnerability** and describe the issue.

That opens a private advisory only you and the maintainer can see. If private
reporting is unavailable to you for any reason, send a direct message to
[@Jagdish1998](https://github.com/Jagdish1998) on GitHub asking for a private
channel — do not include details in the first message.

### What to include

Whatever you have. These four things make a report actionable:

- What an attacker can do, in one sentence.
- Steps to reproduce, or a proof of concept.
- Which part of the project — the static frontend, `server/`, the build, or a
  dependency.
- The version or commit you tested.

### What to expect

|                                         |                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------- |
| First response                          | Within 5 days.                                                         |
| Assessment and a plan                   | Within 14 days of the first response.                                  |
| Fix for a confirmed high-severity issue | As fast as one person reasonably can.                                  |
| Credit                                  | Named in the advisory and the release notes, unless you ask not to be. |

This is a single-maintainer project with no funding, so there is no bug bounty
and no guaranteed SLA. What there is: a real answer, and no argument about
whether a genuine issue counts.

Please give a reasonable window to ship a fix before disclosing publicly.

## Supported versions

Only the current `main` branch and the live GitHub Pages deployment are
supported. There are no maintained release branches; fixes land on `main` and
deploy from there.

| Version                               | Supported |
| ------------------------------------- | --------- |
| `main` (and its Pages deployment)     | ✅        |
| Any older tag, fork, or vendored copy | ❌        |

If you run a fork, you are the maintainer of that deployment — particularly for
the optional backend, where the credentials are yours.

## What the attack surface actually is

Worth reading before you spend time hunting, because the architecture rules out
a lot of common classes.

**The frontend is static and has no server.** Analysis, PDF parsing, export, and
share links all run in the tab. There is no backend for the app itself, no
database, no accounts, no sessions, and no analytics. Nothing you type is
transmitted anywhere, so there is nothing server-side to breach.

**In scope, and genuinely interesting:**

- **Share links.** A profile is encoded into the URL fragment and decoded on
  load. Everything decoded is untrusted input and passes through
  `sanitiseProfile` in `src/lib/profileCodec.ts`. A crafted link that reaches
  script execution, breaks out of React's escaping, or corrupts stored state is
  a real vulnerability.
- **PDF import.** `src/features/import/pdfImport.ts` feeds a user-supplied file
  to `pdf.js` in the browser. Parser-level issues in our heuristics, or a way to
  make the worker do something it should not, are in scope.
- **`localStorage` handling.** Anything stored is read back through the
  sanitisers, because it may have been written by an older version — or by
  another script on the same origin.
- **The optional OAuth backend** (`server/`). The whole of it: the OpenID Connect
  flow, the signed CSRF state cookie (`server/lib/state.js`), the CORS
  allow-list, the rate limiter, and anything that could leak
  `LINKEDIN_CLIENT_SECRET` or a user's access token.
- **The build and release path.** A dependency or workflow issue that could put
  attacker-controlled code into the deployed bundle.
- **Dependency vulnerabilities** that are actually reachable from our code.
  Please say which call path reaches it.

**Out of scope:**

- That a share link is readable by anyone holding it. That is what a share link
  is; the UI says so at the point of copying.
- That profile drafts persist in `localStorage`. That is the autosave feature.
  "Clear my data" removes every `linkedin-optimiser:*` key.
- Anything requiring an attacker to already have script execution or physical
  access to the victim's browser.
- Missing hardening headers on GitHub Pages, which we do not control.
- LinkedIn's own platform, rate limits, or API behaviour. Report those to
  LinkedIn.
- Automated scanner output with no reachable call path or proof of concept.
- Social engineering, and reports about scraping LinkedIn — we do not scrape, and
  [we will not](CONTRIBUTING.md).

## If you are deploying the optional backend

The credentials are yours, so a few things are on you:

- Never commit `.env`. It is gitignored, and `.env.example` holds only
  placeholders.
- Set `FRONTEND_URL` to your exact frontend origin. It is the CORS allow-list, so
  a wildcard or a stale value is the mistake that matters here.
- Set `SESSION_SECRET` to a long random value in production, or let your host
  generate one (`render.yaml` does). Unset, it is derived from a hash of your
  client secret — safe, but one shared fate for two jobs.
- Rotate `LINKEDIN_CLIENT_SECRET` immediately if it is ever exposed, from the
  LinkedIn developer console.
- Keep `NODE_ENV=production` so the state cookie is marked `secure`. It is
  `httpOnly` and `sameSite=lax` either way.

Thanks for taking the time to report things properly.
