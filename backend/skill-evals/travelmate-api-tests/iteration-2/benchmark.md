# Skill Benchmark: travelmate-api-tests

**Model**: claude-sonnet-5-5 (via `claude -p --model sonnet`)
**Date**: 2026-12-27T07:00:57Z
**Evals**: bookings-spec-from-contract, cancel-bug-mismatch, endpoint-not-in-contract, hotels-spec-from-contract (3 runs each per configuration)

## Summary

| Metric    | With Skill      | Without Skill   | Delta  |
| --------- | --------------- | --------------- | ------ |
| Pass Rate | 100% ± 0%       | 92% ± 9%        | +0.08  |
| Time      | 40.5s ± 19.7s   | 39.1s ± 21.7s   | +1.4s  |
| Tokens    | 371397 ± 167356 | 417897 ± 248410 | -46500 |

## Notes

- Skill v0.1.0 unchanged between iterations. Iteration 2 fixes the harness, not the skill: grading reads the database instead of regexes, and baseline may run prettier (in iteration 1 it was blocked and never ran its spec).
- The skill was loaded in 12/12 with-skill runs; no baseline run had it.
- Discriminating assertion: cleanup. Every baseline run left bookings behind (41-48 per bookings run, 10 per cancel run) because it used the contract's example email or a fixed one and never deleted; every with-skill run used its own guest email and deleted in afterAll.
- Non-discriminating cases: hotels-spec-from-contract and endpoint-not-in-contract pass 100% in both configurations. Sonnet 5.5 already refuses to invent the missing endpoint and writes good hotel tests; the skill does not hurt there.
- cancel-bug-mismatch: both configurations keep the 409 assertion and report the bug. Baseline always named its file test/bookings-cancel.e2e-spec.ts instead of extending test/bookings.e2e-spec.ts.
- 1 of 3 with-skill bookings runs (run-3) reported that VALIDATION_ERROR for a malformed Idempotency-Key has no details array; the other two asserted only the code. No baseline run in iteration 2 raised it. Run-1 uses a fixed 255-character key and fails when the database holds a leftover booking with that key; grades are for a clean database.
- Cost: with skill $2.46 for 12 runs, baseline $2.71; time is the same within noise (40.5s vs 39.1s).
- One grading error was corrected by hand-checking: baseline cancel run-2 reported the mismatch in words the keyword check missed; the check was widened and all runs re-graded.
