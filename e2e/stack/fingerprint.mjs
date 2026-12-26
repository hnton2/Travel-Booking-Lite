// Identifies the exact code a gate run tested, so a stale pass cannot be used
// for newer code. Docs are left out: editing them needs no new test run. The
// exception is frontend/README.md, whose data-testid list check-rules.mjs reads.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');
export const GATE_DIR = join(ROOT, 'e2e', '.gate');
export const GATE_RESULT = join(GATE_DIR, 'result.json');

export const git = (...args) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();

const lines = (text) => text.split('\n').filter(Boolean);

/** Files that differ from `base`, staged or not, new ones included. */
export const changedFiles = (base = 'HEAD') => [
  ...new Set([...lines(git('diff', '--name-only', base)), ...lines(git('ls-files', '-o', '--exclude-standard'))]),
];

export function fingerprint() {
  const hash = createHash('sha256');
  const files = lines(git('ls-files', '-c', '-o', '--exclude-standard', 'e2e', 'backend', 'frontend'));
  for (const file of [...new Set(files)].sort()) {
    const path = join(ROOT, file);
    if ((file.endsWith('.md') && file !== 'frontend/README.md') || !existsSync(path)) continue;
    // Git may change line endings on checkout; that is not a code change.
    hash.update(file).update('\0').update(readFileSync(path, 'latin1').replaceAll('\r\n', '\n')).update('\0');
  }
  return hash.digest('hex');
}
