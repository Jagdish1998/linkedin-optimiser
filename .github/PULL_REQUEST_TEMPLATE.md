<!--
Thanks for sending this. If it is your first pull request anywhere: you are in
the right place, and a half-finished PR with a question in it is welcome.

Keep it to one thing. A rule plus a refactor plus a dependency bump is three PRs
and gets reviewed slowly; one rule usually gets reviewed the same day.
-->

## What changed

<!-- One or two sentences. -->

## Why it matters to a user

<!--
Not the implementation — what is different for the person using the app. For a
new rule, this is the `why` you wrote: what was it costing them?
-->

## How to check it

<!--
How a reviewer sees it work. For a rule: text that triggers it and text that
does not. For UI: what to click, and what should happen.
-->

## Checklist

- [ ] `npm run lint && npm run typecheck && npm test` all pass
- [ ] New behaviour has tests. A new rule has a triggering **and** a
      non-triggering case
- [ ] Snapshot changes are intentional and I read the diff
- [ ] No new dependency — or the description below says why it is worth the
      bundle size
- [ ] No `.env`, `dist/`, or `coverage/` in the diff
- [ ] `src/core/` still imports no React and touches no DOM

### If this touches the UI

- [ ] Keyboard reachable with a visible focus ring
- [ ] Checked in both light and dark themes
- [ ] Inputs have real labels; nothing conveyed by colour alone

### If this changes user-facing copy

- [ ] It describes a profile, not a person — no wording that reads as a
      telling-off
- [ ] It does not promise a fact the engine cannot actually know

## Related issues

<!-- "Closes #12", or delete this section. -->
