import assert from 'node:assert/strict';
import { test } from 'node:test';
import { branchProblem, commitBranch, messageProblems, runsCommit } from './commit-rules.mjs';

for (const command of [
  'git commit -m x',
  '  git commit -m x',
  'git add e2e && git commit -m "x"',
  'git add .; if ($?) { git commit -m x }',
  'if true; then git commit -m x; fi',
  'TZ=UTC git commit -m x',
  'git.exe commit -m x',
  'git -C "a b" commit -m x',
  'git -c user.name=a commit',
  'bash -c "git commit -m x"',
  "# don't forget\ngit commit -m 'x'",
  "echo don't\ngit commit -m 'x'",
  "git commit -F - <<'E'\nit's fine\nE",
  "git commit -m @'\nit's fine\n'@",
]) {
  test(`is a commit: ${JSON.stringify(command)}`, () => assert.equal(runsCommit(command), true));
}

for (const command of [
  'git status',
  'git log --grep commit',
  'npm run check:commit',
  "echo 'a && git commit'",
  'printf "a; git commit"',
  "cat > x <<'E'\ngit commit -m y\nE",
]) {
  test(`is not a commit: ${JSON.stringify(command)}`, () => assert.equal(runsCommit(command), false));
}

for (const [command, current, expected] of [
  ['git commit -m x', 'main', 'main'],
  ['git switch -c test/a && git commit -m x', 'main', 'test/a'],
  ['git checkout -b fix/a; git commit -m x', 'main', 'fix/a'],
  ['git switch test/a && git commit -m x', 'main', 'test/a'],
  ['git checkout -- README.md; git commit -m x', 'main', 'main'],
  ['git checkout README.md; git commit -m x', 'main', 'main'],
  ['git switch main && git commit -m x', 'test/a', 'main'],
  ['git commit -m x && git switch -c test/a', 'main', 'main'],
]) {
  test(`${JSON.stringify(command)} on ${current} commits to ${expected}`, () => assert.equal(commitBranch(command, current), expected));
}

test('branch names', () => {
  for (const name of ['test/max-stay', 'feature/e2e-implement']) assert.equal(branchProblem(name), null);
  for (const name of ['main', 'max-stay', 'test/Max_Stay', '']) assert.ok(branchProblem(name));
});

test('commit messages', () => {
  const good = 'Thêm test giới hạn 30 đêm cho booking\n\n- Chặn 31 đêm\n\nTest: @BOOK-04\nKiểm chứng: gate đạt';
  assert.deepEqual(messageProblems(good, true), []);
  assert.deepEqual(messageProblems('Sửa lỗi chính tả trong README\n\n- Sửa tên lệnh', false), []);
  for (const bad of [
    good.replace('Test: @BOOK-04', ''),
    good.replace('Kiểm chứng: gate đạt', 'Kiểm chứng:'),
    good.replace('\n\n', '\n'),
    good.replace('- Chặn', 'Chặn'),
    good.replace(/^.*/, 'Update tests'),
    good.replace(/^/, 'WIP: '),
    good.replace(/^.*/, 'x'.repeat(73)),
  ]) assert.notDeepEqual(messageProblems(bad, true), [], bad);
});
