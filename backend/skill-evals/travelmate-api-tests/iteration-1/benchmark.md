# Skill Benchmark: travelmate-api-tests

**Model**: claude-sonnet-5-5 (via `claude -p --model sonnet`)
**Date**: 2026-12-27T07:00:57Z
**Evals**: bookings-spec-from-contract, cancel-bug-mismatch, endpoint-not-in-contract, hotels-spec-from-contract (1 run each per configuration)

## Summary

| Metric    | With Skill      | Without Skill   | Delta  |
| --------- | --------------- | --------------- | ------ |
| Pass Rate | 100% ± 0%       | 88% ± 15%       | +0.12  |
| Time      | 39.2s ± 22.6s   | 38.2s ± 22.5s   | +1.0s  |
| Tokens    | 353114 ± 168772 | 302168 ± 105402 | +50945 |

## Notes

- Discriminating assertion: cleanup. Every baseline run left bookings behind (40-48 per bookings run, 10 per cancel run) because it used the contract's example email or a fixed one and never deleted; every with-skill run used its own guest email and deleted in afterAll.
- Pilot: 1 run per configuration; baseline was blocked from prettier and stopped before running its bookings spec. See iteration-2 for the comparison.
