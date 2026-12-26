---
name: test-regression
description: Runs the full TravelMate quality gate - rules, types, builds, API and BDD suites with contract coverage, unit tests, stability repeats and mutation checks - and explains failures. Use for regression, before a commit or release, or when asked whether the tests pass.
---

# Regression

1. In `e2e`, run `npm run gate` in the background: it takes several minutes. Do not edit code while it runs, or the run does not count.
2. Read `e2e/.gate/result.json`. Quote numbers only from there, and name every step it lists as `skipped`.
3. On failure, read `e2e/.gate/<step>.log` and find the cause before you change anything:

| Failure | Meaning | Action |
| --- | --- | --- |
| `rules`, `types` | The change breaks a convention | Fix the change |
| `suite`, a test that passed before | The app or the test regressed | Run it on `origin/main` in a separate worktree if unclear; report an app bug, do not adapt the test |
| `suite`, "not covered" | A documented reply has no API test | Add the test |
| `suite`, "Expected to fail, but passed" | A known bug is fixed | Move the test out of `known-bugs.spec.ts` |
| `stability-*` | Flaky: a race in the test or the app | Find the race; no retries or sleeps |
| `mutation-*`, "not caught" | A test cannot fail | Strengthen the test, not the mutant |
| `mutation-*`, "expected exactly one" | The source moved | Update the mutant so it breaks the same rule |

4. After a fix, run the whole gate again.
5. If the change involves SQL, migrations or queries and Docker is running, also run `E2E_DB=supabase npm test` with local Supabase up (`npm run db:start` in `backend`). If you did not, say so.

When called on its own, finish with a short report: passed or failed, the numbers, and the cause of each failure.
