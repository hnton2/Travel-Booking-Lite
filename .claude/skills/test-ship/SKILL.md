---
name: test-ship
description: Finishes TravelMate test work after a passed gate - reviews and updates docs, commits on the right branch with a complete message, and writes the standard report. Use after test-regression, or when asked to commit or report test work.
---

# Docs, commit, report

Needs `e2e/.gate/result.json` with `passed` and `full` true. Otherwise run the `test-regression` skill first.

## 1. Docs
Compare the diff with each file and fix what is no longer true. Change nothing if nothing is.

- `e2e/README.md`: commands, layers, environment, known bugs. Vietnamese.
- `e2e/AGENTS.md`: a new convention or helper that others must use. English.
- `frontend/README.md`: list of `data-testid`, if one was added.
- `backend/README.md`: endpoint table and rules, if the API contract changed.

Leave test counts out of docs: they go stale. Code changes at this point need a new gate run.

## 2. Commit
- Branch: `feature|fix|test|docs|chore/<kebab-case>`, never `main`.
- Stage by path, only files of this task. Look at `git diff --cached --stat` and check for secrets and generated files.
- One commit per purpose. App fixes and tests for something else go in separate commits.
- Message in Vietnamese, taking its numbers from `result.json`:

```
<Động từ + kết quả, tối đa 72 ký tự, không chấm cuối câu>

- <thay đổi gì và vì sao>
- <...>

Test: <mã kịch bản và file API spec đã thêm hoặc sửa>
Kiểm chứng: gate đạt, <n> test, coverage contract <x>/<y>, mutation API <a>, web <b>

<attribution lines Claude Code is configured to add>
```

- Then run `npm run check:commit` in `e2e`. If it fails, amend the commit, as long as it is not pushed.
- If the commit is blocked, do what the message says. Never use `--no-verify`, and never edit the guard or `result.json`.
- Push or open a pull request only when the user asks.

## 3. Report
Fill in [report-template.md](report-template.md) in the user's language and give it as your reply. Copy numbers from `result.json`. Write "Không chạy" plus the reason for anything that did not run. Never leave out a failure, an open question or a known bug.
