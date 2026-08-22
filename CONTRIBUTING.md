# Contributing

Thanks for being here. This project exists so students can fix their LinkedIn
profile without paying for a "career coach", and it is built to be easy to
contribute to on purpose.

**Never sent a pull request before?** This is a good place for your first one.
Adding a rule is a two-file change with a walkthrough written for exactly that
situation: [docs/ADDING_A_RULE.md](docs/ADDING_A_RULE.md). If you get stuck at any
point, open a draft PR and ask — a half-finished PR with a question in it is very
welcome, not a nuisance.

## Setup

You need [Node.js](https://nodejs.org) 20.19 or newer (`.nvmrc` pins 22, so
`nvm use` picks it up).

```bash
git clone https://github.com/Jagdish1998/linkedin-optimiser.git
cd linkedin-optimiser
npm install
npm run dev
```

That is the whole setup — <http://localhost:5173> and you are running the app.
No API keys, no database, no `.env`, no backend. If a change ever requires one of
those to develop against, that is a bug in the change.

## Commands

| Command                 | What it does                                                           |
| ----------------------- | ---------------------------------------------------------------------- |
| `npm run dev`           | Dev server with hot reload.                                            |
| `npm test`              | Run the test suite once.                                               |
| `npm run test:watch`    | Re-run affected tests as you type. This is the one to leave open.      |
| `npm run test:coverage` | Suite plus a coverage report in `coverage/`.                           |
| `npm run lint`          | ESLint. `npm run lint:fix` fixes what it can.                          |
| `npm run typecheck`     | TypeScript, both projects, no emit.                                    |
| `npm run format`        | Prettier, write. `format:check` to verify only.                        |
| `npm run build`         | Typecheck then production build.                                       |
| `npm run dev:server`    | The **optional** OAuth backend. You almost certainly do not need this. |

Before pushing:

```bash
npm run lint && npm run typecheck && npm test
```

CI runs exactly that on Node 20 and 22, plus `format:check` and a production
build.

## Where things live

The five-second version — [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the
full tour:

- **`src/core/`** — the analysis engine. Plain TypeScript, **no React and no
  DOM**. Most contributions are here, and it is where the tests are.
- **`src/features/`** — the screens: the form, the report panel, PDF import.
- **`src/components/ui/`** — generic building blocks (Button, Card, Field…).
- **`src/lib/`** — browser-facing odds and ends: storage, export, share links.
- **`server/`** — the optional OAuth backend. Not needed to run or develop the app.
- **`tests/`** — mirrors `src/core/`.

### The one hard constraint

**`src/core/` may not import React or touch the DOM.** No `window`, no
`document`, no `fetch`, no `localStorage`, no `Date.now()`, no `Math.random()`.

This is enforced by ESLint, so you will find out immediately rather than in
review. It is what keeps the engine testable in milliseconds and keeps the score
reproducible. If a change seems to need one of those, it belongs in
`src/features/` or `src/lib/`, with the pure part factored into `core/`.

## Good first issues

Roughly in order of how self-contained they are:

1. **Add a rule.** Something you wish someone had told you about your own
   profile. See [docs/ADDING_A_RULE.md](docs/ADDING_A_RULE.md).
2. **Add a role track** to `src/core/data/roleKeywords.ts` — the keyword sets are
   thin outside software and data. Civil engineering, nursing, teaching,
   accounting, law, biotech, architecture, logistics: all missing, all valuable,
   and you only need to know one field well.
3. **Improve a `why` or a `fix`.** Genuinely useful. If a finding's wording is
   vague, condescending, or too generic to act on, rewrite it. No new logic.
4. **Add a vocabulary entry** — a buzzword, weak phrase, or action verb in
   `src/core/data/vocabulary.ts`.
5. **Fix a limit that has drifted.** LinkedIn changes its field limits without
   notice. If you spot one, it is one line in `src/core/data/limits.ts`.
6. **Translations.** Not scaffolded yet — open an issue first so we can agree on
   the approach before you write anything.

Issues labelled `good first issue` are kept genuinely small. If one turns out not
to be, say so in the thread — that is useful feedback, not a complaint.

## Standards we hold to

These are not style preferences, they are the reasons the tool is trustworthy.
A PR that breaks one will be sent back even if the code is good.

**Never invent facts.** `src/core/rewrite/` produces scaffolds. Anything it
cannot detect from the profile stays a visible `[placeholder]`. Generating
"increased revenue by 30%" for someone who never measured revenue writes them a
lie to take into an interview. This is not a limitation to be improved away.

**Every finding must be actionable.** A `Finding` carries `why` (what it costs
you) and `fix` (what to do instead). The test harness asserts both are
substantial. A finding without a fix is a complaint.

**No network calls for analysis.** Everything runs in the tab. The landing page
promises this, so any change that breaks it has to change that copy in the same
PR — at which point you will probably reconsider.

**Accessibility is not optional.** Real inputs with real labels, keyboard
reachable, visible focus, `prefers-reduced-motion` honoured, contrast checked in
both themes. Students use screen readers and old phones.

**Do not be mean to the user.** Findings describe a profile, not a person.
"Recruiters skip past this" — not "this is lazy". Someone pasting an empty profile
at 2am is having a hard week.

**No LinkedIn scraping.** It breaks their Terms of Service and would get
contributors' accounts banned. Input is paste and PDF. PRs adding scraping will be
closed.

## Pull request checklist

- [ ] `npm run lint && npm run typecheck && npm test` all pass
- [ ] New behaviour has tests. New rule → a triggering _and_ a non-triggering case
- [ ] Snapshot changes are intentional and you looked at the diff
- [ ] No new dependency without saying in the PR why it is worth the bundle size
- [ ] No `.env`, `dist/`, or `coverage/` in the diff
- [ ] The description says what changed and why it matters to a user

Keep PRs to one thing. A rule plus a refactor plus a dependency bump is three PRs
and will be reviewed slowly. One rule is reviewed the same day.

Small, unglamorous PRs — a typo, a clearer sentence, one rule — are the most
welcome kind. You do not need permission or an issue first for those.

## Commit messages

Nothing strict. A short imperative subject that says what changed:

```
Add rule: flag headlines that are only "Student at X"
Fix skills.duplicates matching across punctuation
```

## Reporting a bug

Use the issue templates — they ask for the profile text that triggered it, which
is nearly always what is needed. **Redact anything you would not post publicly**:
issues are public, and a bug report does not need your real employer.

For anything security-related, do not open an issue. See
[SECURITY.md](SECURITY.md).

## Licence

Contributions are licensed under the [MIT Licence](LICENSE), the same as the
project. By opening a pull request you agree to that.
