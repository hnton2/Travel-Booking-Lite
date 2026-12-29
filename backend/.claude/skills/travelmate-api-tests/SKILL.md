---
name: travelmate-api-tests
description: >-
  Writes and runs end-to-end tests for the TravelMate HTTP API (GET /hotels,
  GET /hotels/{id}, POST /bookings, GET /bookings/{id},
  POST /bookings/{id}/cancel), deriving every case from docs/api-contract.md
  and running them against the local Supabase stack. Use it whenever someone
  asks to write, add, extend or fix e2e, API or contract tests for these
  endpoints, to check that the API still matches the contract, or to cover a
  new error code, even when they only say "viết test cho API booking", "test
  endpoint hủy phòng" or "kiểm tra API có đúng contract không". Not for unit
  tests of a single service, the triage/ prompt script, the MCP server, or
  general questions about Vitest or Nest testing (nestjs-testing covers those).
allowed-tools: Read Grep Glob Write Edit Bash(npx vitest run:*) Bash(node .claude/skills/travelmate-api-tests/scripts/contract-coverage.mjs:*)
metadata:
  owner: hnton
  version: 0.2.0
  review-by: 2027-03-31
---

# TravelMate API tests

These tests enforce the contract. A test that passes against wrong behaviour is worse than no test, because it tells the team the API is fine. So `docs/api-contract.md` decides what a test expects, not the current code. Paths below are relative to `backend/`.

## Workflow

Copy this checklist into your reply and tick it off as you go:

```
- [ ] 1. Read the contract for each endpoint asked about
- [ ] 2. List the cases
- [ ] 3. Write or extend the spec
- [ ] 4. Run it twice (at most 3 fix rounds)
- [ ] 5. Check coverage
- [ ] 6. Report
```

### 1. Read the contract

Read "Quy ước chung", "Lỗi" and the section of each endpoint in `docs/api-contract.md`. If the file is missing, ask for it rather than working from the code.

If the endpoint or behaviour asked about is not in the contract, stop and say so. That includes everything under "Cần nhóm chốt", which lists what the API does not do yet. Do not invent paths, fields, status codes or error codes, and do not add an endpoint to `src/` to make a test pass: a test for an imagined endpoint either fails or, worse, gets the endpoint built without the team deciding it. Offer to write the test once the contract covers it.

### 2. List the cases

Write the list before any code; it becomes the coverage table in the report. For each endpoint:

- The success path: status and the full body with `toEqual`, using the shapes in the contract.
- Every error code on the endpoint's "Lỗi:" line: status and `code`, plus a non-empty `details` for `VALIDATION_ERROR` and `INVALID_STAY_DATES`. One code can have several causes in different parts of the API (a body field, a query parameter, a header); assert `details` for each cause, because they are produced by different code.
- Each rule in the endpoint's tables, at its boundary: price bounds are inclusive, `limit` accepts 1 and 50 and rejects 51, city matching ignores accents, an empty parameter means no filter.
- Each stated behaviour: every row of the Idempotency-Key table, simultaneous requests, status moving only from `CONFIRMED` to `CANCELLED`.

### 3. Write the spec

Use one file per resource, `test/hotels.e2e-spec.ts` and `test/bookings.e2e-spec.ts`. If the file exists, read it and extend it instead of duplicating cases. For a new file start from `assets/e2e-spec.template.ts`. Before writing a booking test, read `references/test-data.md` for the seed data and the data rules. The rules that matter most:

- Build the app with `createTestApp()` from `test/create-test-app.ts`. It refuses a non-local `SUPABASE_URL`. Never point tests at the deployed URL: they create and cancel real rows.
- Assert `statusCode` and `code`, never the wording of `message`, which the contract says may change.
- Seed rows are shared with other tests and with people using the local app. Read them, but never cancel or change `BK-101` to `BK-105`; create your own booking when a case needs one to cancel.
- Give each file its own guest email and delete those bookings in `afterAll` with `deleteTestBookings()` from `test/delete-test-bookings.ts`, never with a delete query of your own. Use stay dates in 2099 so "not before today" never flips; for the past-date case use a fixed past date.
- Send a fresh `Idempotency-Key` (`randomUUID()`) with every booking request unless the case is about reusing one. A key the API accepts must never be a fixed string, even in the 255-character case.
- Never assert the next booking id or a count of all bookings: other tests create bookings too. Match the id with `/^BK-\d{4,}$/`.

### 4. Run it twice

```bash
npx vitest run --config vitest.config.e2e.ts test/<file>
```

This needs the local stack (`npm run db:start`). If it is not running, start it or ask; never switch to a hosted project. Run the file a second time after it passes: the second run catches tests that depend on data the first run changed.

When a test fails, decide which side is wrong before touching anything:

- The test is wrong (a typo, a wrong seed fact, a wrong helper): fix the test.
- The API disagrees with the contract: keep the test asserting the contract, do not loosen it and do not edit `src/`. Record it as a contract mismatch for the report. Fixing the API or the contract is the team's call.

Stop after 3 fix rounds. Report what still fails and why instead of trying more variations.

### 5. Check coverage

```bash
node .claude/skills/travelmate-api-tests/scripts/contract-coverage.mjs test/<file> [more files]
```

The script lists every error code the contract names for each endpoint of that resource and whether the spec asserts it. Add the missing cases, or say in the report why one is skipped (for example, `INTERNAL_ERROR` cannot be produced against a healthy stack).

### 6. Report

Use this shape:

```
**Tests**: <file>, <N> cases, run twice: <pass | what failed>
**Coverage**: <contract item> → <test name>, one line each
**Contract mismatches**: <contract says> vs <API returned>, one line each, or "none"
**Not covered**: <item> — <reason>
```
