# AGENTS.md

BDD E2E (playwright-bdd) and API tests (Playwright) for the whole TravelMate stack. Commands and strategy are in README.md.

## Rules for agents

- `.feature` files are the spec that people approve. When a scenario fails, fix the code or the steps. Change a scenario only when a person asked for that behaviour change.
- Never get to green by loosening an assertion, adding a retry, `waitForTimeout`, `test.skip` or `test.fail()`. `known-bugs.spec.ts` only takes bugs a person has agreed to defer.
- A new business rule needs an API test and a mutant in `stack/mutants.mjs`. It needs a scenario only if it changes what a guest can do; every scenario has its own web mutant.
- Every reply and error code in the OpenAPI contract has an API test: the gate compares them.
- Work through the skills in `../.claude/skills`: `test-feature` (whole workflow), `test-regression` (gate), `test-ship` (docs, commit, report).
- Before you say you are done: `npm run gate`. A hook blocks commits of test code that it has not passed. Report the real output.

## Conventions

- Features and steps are in English. Quoted UI text stays Vietnamese, exactly as the app shows it.
- Scenarios describe what the guest does and sees: no selectors, URLs or HTTP. Give each one a tag id, such as `@BOOK-06`.
- Select by `data-testid`; the list in `../frontend/README.md` is a contract.
- After navigating to a page with a client component (booking form, cancel button), wait with `hydrated()` before typing or clicking.
- Create your own data with `bookingInput()` or the `guest` fixture. Never change seed rows, and never count all rows: tests run in parallel.
- The browser never calls the API, so `page.route()` cannot mock it. Use the `network` fixture to break or inspect those calls.
- Call the API through the `api` fixture: it checks every reply against OpenAPI.
- The default database is a stand-in. Before you report a database-related bug, reproduce it with `E2E_DB=supabase`.
- Never point this suite at the deployed API. It writes data, and that database is shared.
