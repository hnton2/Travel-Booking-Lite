---
name: test-feature
description: Full workflow for adding or changing TravelMate tests - plan, approval, implement, independent review, full gate, docs, commit, report. Use when asked to write tests for a feature, requirement, bug or diff in this repo.
argument-hint: "[requirement, bug, or branch to cover]"
---

# Test a feature

Target: $ARGUMENTS

If there is no target, use the current branch's changes against `origin/main`; if there are none either, ask.

You coordinate. The agents judge and write; `npm run gate` decides. Do the phases in order and tell the user in one line when each starts.

## 1. Prepare
Read `e2e/AGENTS.md`. Run `git status -sb`. If you are on `main`, create `test/<kebab-name>` (`feature/`, `fix/` when the work includes that). If unrelated changes are uncommitted, ask what to do with them.

## 2. Plan
Give `test-planner` the target in the user's own words plus any links or files they gave. Check its plan against the requirement yourself: is a rule missing?

**Stop for approval.** Show the user the questions, the new tests table and the scenario text, in the user's language (scenarios stay in English). Go on only after the user approves. Silence, or approval of an earlier version, is not approval.

## 3. Implement
Give `test-implementer` the full approved plan and the user's answers. For one or two small cases, do it yourself by the same rules (`.claude/agents/test-implementer.md`).

An app bug found here goes to the user: fix the app, defer it (then `known-bugs.spec.ts`), or change the requirement. That is their decision.

## 4. Review
Give `test-reviewer` the approved plan and say where the diff is. Do not add your opinion of the work or the implementer's claims. Fix blockers, then ask for a new review. After two rounds with blockers left, stop and show them to the user.

## 5. Gate, docs, commit, report
Follow the `test-regression` skill, then the `test-ship` skill.

## Do not
- Weaken a test, rule, mutant or gate step to get to green.
- Say a phase is done without its output: the approved plan, the reviewer's verdict, `e2e/.gate/result.json`.
- Skip a phase silently. If one cannot run, say so in the report.
