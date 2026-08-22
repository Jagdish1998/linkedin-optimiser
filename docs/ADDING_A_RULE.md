# Adding a rule

This is the most useful contribution you can make, and it is deliberately small:
**one entry in a rule module, one entry in a test table.** No registration
ceremony, no boilerplate file, nothing to wire up.

If you have ever looked at your own LinkedIn profile and thought "someone should
have told me not to do that" — that is a rule. Write it.

## Before you write code

Two questions, because they are the two things that come up in review:

**Is it objectively checkable from pasted text?** "Headline is under 40
characters" is. "Headline is boring" is not — that is a judgement call, and the
tool would be guessing. If the check needs a fact we cannot see (whether you have
a profile photo), it belongs in `ProfileChecklist` and the `completeness` section.

**Can you say why it costs the user something?** Every finding carries a `why`,
and the test harness enforces that it is non-trivial. "Recruiters filter searches
by skill, so a profile with none is excluded before anyone reads a word of it" is
a why. "It's best practice" is not. If you cannot finish the sentence, the rule
is probably a style preference rather than a rule.

## Step 1 — Write the rule

Pick the section module: `src/core/rules/{headline,about,experience,skills,completeness}.ts`.
Add an entry to the exported array. Here is a complete, real one:

```ts
defineRule({
  id: 'skills.duplicates',
  section: 'skills',
  weight: 1,
  evaluate(ctx) {
    const skills = cleanList(ctx.profile.skills);
    if (skills.length === 0) return skip(); // nothing to judge

    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const skill of skills) {
      const key = canonicalSkill(skill); // 'Node.js' and 'nodejs' collapse
      if (!key) continue;
      const first = seen.get(key);
      if (first) duplicates.push(`"${skill}" duplicates "${first}"`);
      else seen.set(key, skill);
    }

    if (duplicates.length === 0) return pass();

    return flag(
      gradient(duplicates.length, 5, 0), // 5 dupes → 0, 0 dupes → 1
      f(
        'duplicates',
        'polish',
        `${duplicates.length} skills are duplicates`,
        'Listing the same skill twice under different spellings wastes a slot and splits any endorsements between the two entries instead of concentrating them.',
        'Keep one spelling of each — preferably the one LinkedIn suggests as you type, since that is the version its search matches against.',
        duplicates.slice(0, 5) // evidence: show what we matched
      )
    );
  },
});
```

That is the whole rule. It is now live.

### The three return values

| Return                     | Meaning                                                                                   | Effect on the score             |
| -------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------- |
| `pass()`                   | Ran, found nothing wrong.                                                                 | Counts as 1.                    |
| `flag(score, ...findings)` | Found something. `score` 0 (total miss) to 1 (nearly fine).                               | Counts as `score`.              |
| `skip()`                   | **Cannot** judge — a keyword check with no target role, a duplicate check with no skills. | Excluded from scoring entirely. |

`skip()` versus `flag(0, …)` is the distinction to get right. Scoring someone
zero for a question they were never asked is what makes a scoring tool feel
arbitrary, so if your rule has no basis to judge, skip. It also keeps sections
from double-counting: `skills.thin` skips below 5 skills because `skills.too-few`
already owns that range.

### Partial credit

Prefer a gradient to a cliff. `gradient(value, bad, good)` maps a value onto
`0..1`:

```ts
gradient(skills.length, 0, 5); // 0 skills → 0, 3 → 0.6, 5+ → 1
gradient(duplicates.length, 5, 0); // reversed: more is worse
```

Cliffs make the score jump three points when someone types one character, which
reads as a bug even when it is not.

### Choosing `weight`

`weight` is relative **within the section only** — you never have to think about
the overall total. Look at the siblings in the same file and pick accordingly:
`3` for a rule that reflects something central, `1` for a detail. The section's
share of the overall score is set once per audience mode in
`SECTION_WEIGHTS` (`src/core/scoring.ts`).

### Choosing `severity`

- `critical` — actively costs opportunities right now. No skills at all; no
  photo. Use sparingly; if everything is critical, nothing is.
- `important` — a clear, measurable improvement. Missing role keywords.
- `polish` — worth doing once the above are done. Duplicate skills.

### Ids are permanent

`id` is a stable dotted string, `section.thing`, and it must start with its own
section name (there is a test). It appears in exported reports and shared links,
so **never renumber or reuse an id.** Retire one rather than repurpose it.

The finding id is built for you: `f('duplicates', …)` inside a module that did
`const f = findingsFor('skills')` produces `skills.duplicates`.

### Mode gating

Only if the rule is genuinely meaningless for some audience:

```ts
appliesTo: ['student', 'jobSeeker'],  // Open-to-Work is irrelevant to a recruiter
```

Reach for this rarely. All four modes should mostly run the same rules — the
audience changes the _weighting_, not the rubric. A student is not judged by a
different standard, they are judged by the same standard weighted for someone
with no full-time experience yet.

### Constants belong in `data/`

Do not inline `220` or `50`. LinkedIn owns those numbers and changes them without
notice, so they live in `src/core/data/limits.ts` and rules read
`LIMITS.headline.hard`. When one drifts, a contributor edits one line.

Note the distinction the file makes: `hard` limits are enforced by LinkedIn's own
editor, while `previewTarget` / `seeMoreTarget` are _our_ recommendations derived
from where its UI visually truncates. Truncation is responsive, so treat those as
soft gradients rather than cliffs.

Word lists go in `src/core/data/vocabulary.ts`; role keyword tracks go in
`src/core/data/roleKeywords.ts`.

### What you may not do inside a rule

`src/core/` is pure, and ESLint enforces it. In a rule you cannot use `window`,
`document`, `fetch`, `localStorage`, `Date.now()`, or `Math.random()`, and you
cannot import React. If you need the current time, it is on the context the
engine hands you — the caller injects it. See
[ARCHITECTURE.md](./ARCHITECTURE.md).

## Step 2 — Add the test cases

Open the matching `tests/core/rules/<section>.test.ts` and add to the exported
case table. **Every rule needs at least one triggering case and one
non-triggering case** — a `pass` or a `skip`:

```ts
import { withSkills } from '../../fixtures/profiles';
import { type RuleCase, runCases } from '../../helpers/rules';

export const skillsCases: readonly RuleCase[] = [
  // …existing cases…
  {
    rule: 'skills.duplicates',
    name: 'flags Node.js listed twice under different spellings',
    profile: withSkills(['Node.js', 'nodejs', 'React', 'SQL', 'Figma']),
    expect: 'trigger',
    finding: 'skills.duplicates',
  },
  {
    rule: 'skills.duplicates',
    name: 'accepts a list with no repeats',
    profile: withSkills(['Node.js', 'React', 'SQL', 'Figma', 'Git']),
    expect: 'pass',
  },
  {
    rule: 'skills.duplicates',
    name: 'skips when there are no skills to compare',
    profile: withSkills([]),
    expect: 'skip',
  },
];

runCases('skills', skillsCases);
```

Optional fields: `mode` to run under a specific audience, `finding` to assert an
exact finding id, `maxScore` when partial credit is the point of the case.

Build profiles with the helpers in `tests/fixtures/profiles.ts` rather than by
hand — `withHeadline`, `withAbout`, `withExperience`, `withSkills`,
`withChecklist`, or `profile({ … })` for anything else. Each returns a valid
`ProfileInput` so your case specifies only the field under test.

**If you forget this step, CI tells you.**
`tests/core/rules/coverage.test.ts` walks the registry and fails by name:

```
✗ skills.duplicates has cases
  → skills.duplicates is never made to fire
```

That meta-test exists because the alternative failure mode — a rule that quietly
never runs — is much worse than a red build.

## Step 3 — Check the blast radius

```bash
npm test
```

Three things can legitimately go red beyond your own cases:

**Golden snapshots** (`tests/core/__snapshots__/`). Three fixture profiles —
weak student, mid job-seeker, strong professional — have their whole report
snapshotted. A new rule moves those scores, and the diff shows you by how much.
Read it before you accept it: if adding a polish-level rule drops the strong
professional by fifteen points, your weight is wrong. Then:

```bash
npm test -- -u
```

**The monotonicity property test.** Resolving a finding must never lower the
score. If your rule breaks this it is usually because it interacts with a
sibling — fixing X trips rule Y. Skip in the range another rule owns.

**Weights summing to 100.** If you touched `SECTION_WEIGHTS`, every row must
still sum to 100.

## Step 4 — Open the PR

```bash
npm run lint && npm run typecheck && npm test
```

In the description, say what the rule checks and _why it costs the user
something_. A sentence is plenty. If you learned it the hard way from your own
job search, say that — it is the most convincing possible justification.

## Adding a whole new section

Rarer, but no harder:

1. Add the id to `SectionId` and `SECTION_IDS` in `src/core/types.ts`.
2. Add a label to `SECTION_LABELS` in `src/core/scoring.ts`.
3. Add a weight to **all four** rows of `SECTION_WEIGHTS`, keeping each at 100.
4. Create `src/core/rules/<section>.ts` exporting `<section>Rules`.
5. Add one import and one spread to `src/core/rules/index.ts`.
6. Create `tests/core/rules/<section>.test.ts` and add its case table to
   `ALL_CASES` in `coverage.test.ts`.

The UI picks the new section up on its own — `ReportPanel` renders whatever
sections the report contains.

## Adding a role track

`src/core/data/roleKeywords.ts` holds tracks as
`{ id, label, must[], nice[] }`. Adding one makes it available in the target-role
picker and feeds `about.keyword-coverage` and `skills.role-gaps` automatically.

Keep `must` genuinely essential — a term a recruiter for that role would
realistically filter on — and put everything else in `nice`. An inflated `must`
list produces false "you are missing X" findings, which is worse than no advice.
