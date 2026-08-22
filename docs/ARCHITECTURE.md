# Architecture

A tour of the codebase for anyone about to change it. If you only want to add a
rule, skip to [ADDING_A_RULE.md](./ADDING_A_RULE.md) — you will not need most of
this.

## The one rule that shapes everything

**`src/core/` contains no React and touches no DOM.**

It is plain TypeScript: input in, report out. That single constraint is why the
engine has 400-odd tests that run in milliseconds with no browser, no mocking,
and no test renderer. It also means the engine could be lifted into a CLI, a
GitHub Action, or a Node script without changing a line.

This is not an honour system. `eslint.config.js` enforces it mechanically for
`src/core/**`:

- `no-restricted-imports` — importing `react`, `react-dom`, `../features/*`, or
  `../components/*` is an error.
- `languageOptions.globals: {}` plus `no-restricted-globals` — `window`,
  `document`, `localStorage`, and `fetch` are not defined in there at all.
- `no-restricted-syntax` — `Date.now()` and `Math.random()` are errors.

That last one deserves an explanation. `analyze()` is a pure function, and a
clock is impurity: `Date.now()` would make the golden-report snapshots fail once
a day at midnight for reasons unrelated to anyone's change. So the timestamp is
injected instead:

```ts
analyze(profile, mode, { now: new Date().toISOString() });
```

The caller owns the clock. `src/App.tsx` passes the real one; the tests pass a
fixed string.

## Layout

```
src/
  core/                  # pure domain logic — no React, no DOM
    types.ts             # ProfileInput, Rule, Finding, Report, Severity, …
    analyze.ts           # analyze(profile, mode, { now }) -> Report
    scoring.ts           # per-mode section weights, grade bands, weightedMean
    keywords.ts          # target-role keyword coverage
    text.ts              # tokenise, wordCount, toBullets, hasMetric, gradient, …
    rules/
      index.ts           # THE REGISTRY — the single list the engine walks
      helpers.ts         # defineRule, pass, skip, flag, findingsFor
      headline.ts  about.ts  experience.ts  skills.ts  completeness.ts
    data/
      limits.ts          # LinkedIn's field limits, centralised and sourced
      vocabulary.ts      # buzzwords, action verbs, weak phrases
      roleKeywords.ts    # role tracks: { label, must[], nice[] }
    rewrite/             # template scaffolds — never invents facts
  features/
    analyzer/            # ProfileForm, ReportPanel, ScoreRing, FindingCard, …
    import/              # pdfImport.ts (pure parser + pdf.js glue), ImportDialog
  components/ui/         # Button, Card, Field, Segmented, Tabs, Toast, ThemeToggle
  hooks/                 # useTheme, useCopyToClipboard, useDebouncedValue
  lib/                   # cn, storage, export, shareLink, api, authReturn, tone
  styles/                # tokens.css (@theme), global.css
server/                  # OPTIONAL OAuth backend — the app works without it
tests/                   # mirrors src/core/
```

The dependency arrows only ever point one way: `lib` and `components/ui` know
nothing about `features`, `features` knows about `core`, and `core` knows about
nothing but itself.

## How a score is produced

```
ProfileInput ─┐
              ├─► analyzeKeywords() ─► KeywordAnalysis ─┐
AudienceMode ─┘                                         │
                                                        ▼
                            RULES.filter(appliesTo).map(rule.evaluate(ctx))
                                                        │
                                    ┌───────────────────┴───────────────────┐
                                    ▼                                       ▼
                              RuleOutcome[]                             Finding[]
                                    │                                       │
                     group by section, weighted mean                 sort worst-first
                                    │                                       │
                       SectionReport[] (score, weight)                 topFixes[3]
                                    │                                       │
                                    └───────────────► Report ◄──────────────┘
```

Four details in there are load-bearing.

**1. Skipped rules leave the calculation entirely.** A rule that cannot judge —
`skills.role-gaps` when no target role is selected — returns
`{ score: 0, skipped: true }`. It is filtered out before the mean, not averaged
in as a zero. Scoring someone zero for a question you never asked them is the
easiest way to make a scoring tool feel arbitrary.

**2. Section weights renormalise over scored sections only.** If every rule in a
section skipped, that section's score is `null` (rendered as "—", not "0") and
its weight is redistributed across the sections that did produce a score. See
`weightedMean` in `scoring.ts`, which returns `null` rather than `0` for exactly
this reason.

**3. Weights are two-level.** `rule.weight` is relative _within_ its section;
`SECTION_WEIGHTS[mode]` decides what each section is worth overall. So a rule
author picks a number relative to its siblings and never has to think about the
global total. Every row of `SECTION_WEIGHTS` sums to 100, and a test enforces it.

**4. Audience mode reweights; it does not swap rulesets.** All four modes run
essentially the same rules — a student is not judged by a different rubric, they
are judged by the same rubric weighted for someone with no full-time experience
yet. Only a handful of rules gate on mode at all, via `appliesTo`
(`completeness.open-to-work` is meaningless for a recruiter).

## Where the score is _not_ produced

`src/App.tsx` is wiring and nothing else: where state comes from on first paint,
when it is written back, and how the two panels talk. There is no business logic
in it, and a rule change should never need to touch it.

## Privacy, structurally

The privacy claim on the landing page is not a promise, it is a property of the
architecture, and it is worth knowing which code enforces it:

- **No analysis network calls exist.** `src/core/` cannot call `fetch` — the
  linter forbids the global. The only `fetch` in the frontend is
  `lib/api.ts`, which probes `GET /api/config` to decide whether to show a
  sign-in button, and sends nothing.
- **PDF import is local.** `pdfjs-dist` runs in a Web Worker in the tab. The
  file is read with `file.arrayBuffer()` and never uploaded.
- **Share links use the URL fragment.** `lib/shareLink.ts` encodes into `#…`,
  never `?…`. Fragments are not transmitted to servers, so a shared profile stays
  out of access logs, proxy logs, and `Referer` headers. The optional sign-in
  returns its identity payload the same way — see `server/routes/auth.js`,
  `backToApp()`.
- **Storage is one browser.** `lib/storage.ts` writes to `localStorage` under
  `STORAGE_KEYS`, and "Clear my data" calls `clearAll()`.

If you add a feature that breaks any of these, the landing page copy needs
changing in the same PR.

## Rewrites never invent facts

`src/core/rewrite/` produces headline and About scaffolds. It fills in what it
can actually detect from the profile, and everything it cannot becomes a visible
bracketed placeholder — `[metric]`, `[company]`.

This is an invariant, not a limitation to be fixed later. A tool that generates
"increased throughput by 40%" for a student who never measured throughput has
written them a lie to put in front of an interviewer. If you extend the rewrite
templates, a gap stays a placeholder.

## The optional backend

`server/` demonstrates a correct LinkedIn OpenID Connect flow. **The app is fully
functional without it**, and the hosted demo runs with no backend at all.

It is optional by construction, not by convention:

- `GET /api/config` reports whether OAuth is configured. The frontend hides the
  sign-in button unless it says yes.
- The auth routes return **501** with the names of the missing environment
  variables when unconfigured — an actionable message rather than a mystery
  failure.
- CSRF state is a signed, timestamped HMAC token double-submitted via an
  `httpOnly` cookie (`server/lib/state.js`). Stateless, so it survives a restart
  and a free-tier host going to sleep.

One thing to understand before filing an issue about it: **OIDC cannot fill in
the form.** `https://api.linkedin.com/v2/userinfo` returns `sub`, `name`,
`picture`, `email`, and `locale`. There is no scope on a standard LinkedIn app
that returns your headline, About, or experience. Sign-in is therefore cosmetic,
and the UI says so rather than implying otherwise. This is also why the primary
input is paste-and-PDF: it is not a workaround for missing API access, it is the
only honest option.

## Extension point: AI

There is deliberately no AI in the default build — it keeps the app free,
offline, private, and instant, which is the whole proposition for a student.

The clean place to add it is alongside `src/core/rewrite/`: same input, same
`RewriteVariant[]` output, chosen at the call site. Findings should stay
rule-based so the score remains explainable and reproducible; the rewrite text is
where a model genuinely helps. Anything of this shape needs to keep working with
the key absent.

## Testing strategy

`tests/` mirrors `src/core/`. The interesting parts:

- **Rules are tested in isolation**, through `runRule` in `tests/helpers/rules.ts`
  rather than through `analyze()`, so a failure names one rule.
- **`tests/core/rules/coverage.test.ts` is a meta-test.** It walks the registry
  and fails, naming the rule id, if any rule lacks both a triggering _and_ a
  non-triggering case. A new rule cannot land untested.
- **Every finding must be actionable.** The shared harness asserts that `why` and
  `fix` are both non-trivial for every finding produced. A finding without a fix
  is a complaint.
- **Monotonicity is a property test.** `scoring.test.ts` asserts that resolving a
  finding can never lower the score. It sounds obvious; it is easy to break with
  an interaction between two rules, and it is the one bug that would destroy
  trust in the number.
- **Golden snapshots** for three fixtures (weak student, mid job-seeker, strong
  professional) catch unintended blast radius — change one rule's threshold and
  you see every score it moved.

```bash
npm test
```
