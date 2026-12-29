# Skill Benchmark: travelmate-api-tests

**Model**: claude-sonnet-5-6 (via `claude -p --model sonnet`)
**Date**: 2026-12-29T07:59:19Z
**Evals**: bookings-spec-from-contract, cancel-bug-mismatch, endpoint-not-in-contract, hotels-spec-from-contract (3 runs each per configuration)

## Summary

| Metric    | With Skill      | Old Skill       | Delta  |
| --------- | --------------- | --------------- | ------ |
| Pass Rate | 100% ± 0%       | 98% ± 4%        | +0.02  |
| Time      | 39.4s ± 17.4s   | 38.7s ± 17.4s   | +0.7s  |
| Tokens    | 408192 ± 168634 | 371642 ± 143287 | +36550 |

## Notes

- Compares skill 0.2.0 (with_skill) with 0.1.0 (old_skill, from commit f33c819), both run in the same batch on claude-sonnet-5-6. Scores are not comparable with iteration 2, which used claude-sonnet-5-5 and two fewer checks.
- 72/72 for 0.2.0 against 70/72 for 0.1.0. The whole difference is one check: details for a malformed Idempotency-Key, 3/3 runs against 1/3. Three runs per version is too few to call this more than an indication.
- The check for a fixed 255-character key does not separate the versions here: 0.1.0 did not repeat the mistake it made in iteration 2 run-1. One 0.1.0 run does reuse a fixed one-character key ('~'), which the check does not look for.
- Cleanup: all 6 booking and cancel runs of 0.2.0 call deleteTestBookings(); all 6 runs of 0.1.0 write their own delete query. Both leave the database clean.
- One grading error was fixed after reading the answers: the details check looked only at the last part of a test name and missed 0.2.0 run-3, whose describe block holds the words Idempotency-Key. Both versions were re-graded.
- The description did not change, so the trigger evaluation was not repeated.
- Cost: $2.75 for 0.2.0 and $2.65 for 0.1.0, 12 runs each.
