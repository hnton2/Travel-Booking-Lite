// Claude Code hook (.claude/settings.json), run before each shell command. Stops
// `git commit` on main, and commits of test code that no full gate has passed.
// It guards against mistakes; it is not a security boundary.
import { existsSync, readFileSync } from 'node:fs';
import { commitBranch, runsCommit } from './commit-rules.mjs';
import { changedFiles, fingerprint, GATE_RESULT, git } from './fingerprint.mjs';

const TEST_CODE = /^e2e\/(tests|stack|playwright\.config|package)/;

function reasonToBlock(command) {
  if (commitBranch(command, git('branch', '--show-current')) === 'main') {
    return 'it would go to main. Create a branch first, such as test/<name>.';
  }
  // Hooks see the command before a `git add` in it has run, so look at all changes.
  if (!changedFiles().some((file) => TEST_CODE.test(file))) return null;

  if (!existsSync(GATE_RESULT)) return 'test code changed but the gate has not run. Run `npm run gate` in e2e.';
  const gate = JSON.parse(readFileSync(GATE_RESULT, 'utf8'));
  if (!gate.passed) return 'the last gate run failed. Fix it and run `npm run gate` in e2e again.';
  if (!gate.full) return 'the last gate run was --quick. Run `npm run gate` in e2e without it.';
  if (gate.fingerprint !== fingerprint()) return 'code changed after the last gate run. Run `npm run gate` in e2e again.';

  // The gate tested the working tree; the commit takes what is staged.
  const stale = git('status', '--porcelain')
    .split('\n')
    .filter((line) => /^[^ ?][^ ]/.test(line) && TEST_CODE.test(line.slice(3)));
  if (stale.length && !/\bgit(\.exe)?\s+add\b/.test(command)) {
    return `staged content differs from what the gate tested. Run git add again for: ${stale.map((line) => line.slice(3)).join(', ')}`;
  }
  return null;
}

let reason = null;
try {
  let input = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
  const command = JSON.parse(input).tool_input?.command ?? '';
  if (runsCommit(command)) reason = reasonToBlock(command);
} catch (error) {
  // Only exit code 2 blocks, so a crash would let the commit through.
  reason = `the guard itself failed (${error.message}).`;
}
if (reason) {
  console.error(`Commit blocked: ${reason}`);
  process.exitCode = 2;
}
