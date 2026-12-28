# Changelog

Owner: hnton. Versions follow semver: a change to what the skill asks of the agent is minor, a fix to wording or data is a patch. Each release links the evaluation it passed; the harness is in `backend/skill-evals/travelmate-api-tests/`.

## 0.1.0 — 2026-12-27

First version.

- Workflow: read the contract, list cases, write or extend the spec, run it twice (at most 3 fix rounds), check coverage, report.
- Stops when an endpoint is not in `docs/api-contract.md` instead of inventing it.
- Keeps a failing test that asserts the contract and reports a contract mismatch, instead of loosening the test or editing `src/`.
- `scripts/contract-coverage.mjs`: read-only check that every error code the contract lists for an endpoint is asserted.
- `references/test-data.md`: seed hotels and bookings, and the data rules (own guest email, cleanup, 2099 dates, seed read-only).
- Evaluation: trigger 24/24 labelled prompts (precision 1.0, recall 1.0, Sonnet, 3 runs each); outcome 66/66 assertions vs 60/66 for a no-skill baseline (4 cases × 3 runs); details in `skill-evals/travelmate-api-tests/README.md`.
- Known gaps: a spec may reuse a fixed `Idempotency-Key` at the 255-character boundary, which fails if a leftover booking holds that key; `details` is not always asserted for a malformed key. The skill triggers when Claude Code is opened in `backend/`; opened at the repo root it was not picked up in 3 of 3 tries. Scripts and permissions have not had a peer review yet.
