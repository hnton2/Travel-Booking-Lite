// Shared by mutation-check.mjs (API) and mutation-check-web.mjs (frontend).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const HERE = resolve(import.meta.dirname, '..');
export const BACKEND = resolve(HERE, '../backend');
export const FRONTEND = resolve(HERE, '../frontend');

const CONCURRENCY = 2;
const output = mkdtempSync(join(tmpdir(), 'mutants-'));

/** Replaces `from`, which must occur exactly once, so no mutant goes stale unnoticed. */
export function mutate(code, { name, file, from, to }) {
  if (code.split(from).length !== 2) {
    throw new Error(`${name}: expected exactly one "${from}" in ${file}. Update the mutant.`);
  }
  return code.replace(from, () => to);
}

const servers = new Set();
/** Starts a server and waits until it answers. */
export async function start(args, cwd, env, url) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: 'ignore' });
  servers.add(child);
  for (const deadline = Date.now() + 60_000; Date.now() < deadline; ) {
    if (child.exitCode !== null) break;
    try {
      if ((await fetch(url)).ok) return child;
    } catch {
      // Not listening yet.
    }
    await new Promise((wait) => setTimeout(wait, 100));
  }
  throw new Error(`${args[0]} did not start`);
}

export async function stop(child) {
  servers.delete(child);
  if (child.exitCode !== null) return;
  const exited = new Promise((done) => child.once('exit', done));
  child.kill();
  await exited;
}

export const stopAll = () => Promise.all([...servers].map(stop));

function failedTests(suite) {
  return [
    ...(suite.specs ?? []).filter((spec) => spec.tests.some((test) => test.status === 'unexpected')).map((spec) => spec.title),
    ...(suite.suites ?? []).flatMap(failedTests),
  ];
}

/** Runs Playwright against servers that are already up. */
export function runTests(name, args, env) {
  return new Promise((done) => {
    let stdout = '';
    const child = spawn(
      process.execPath,
      ['node_modules/@playwright/test/cli.js', 'test', '--reporter=json', `--output=${join(output, name)}`, ...args],
      { cwd: HERE, env: { ...process.env, E2E_EXTERNAL_STACK: '1', ...env }, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.on('close', () => {
      try {
        const report = JSON.parse(stdout.slice(stdout.indexOf('{')));
        done({ passed: report.stats.expected, failed: report.suites.flatMap(failedTests) });
      } catch {
        done({ passed: 0, failed: [] });
      }
    });
  });
}

/**
 * Runs every mutant and reports. The one without `file` is the control: with
 * nothing broken the tests must pass, or a caught mutant proves nothing.
 */
export async function checkMutants(mutants, run) {
  let problems = 0;
  const queue = [...mutants.entries()];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [index, mutant] = next;
      const { passed, failed } = await run(mutant, index);
      const good = mutant.file ? failed.length > 0 : passed > 0 && failed.length === 0;
      if (!good) problems++;
      const verdict = failed.length ? `caught by "${failed[0]}"` : passed ? 'not caught' : 'DID NOT RUN';
      console.log(`${good ? 'ok  ' : 'FAIL'} ${mutant.name.padEnd(17)} ${mutant.rule}: ${good && !mutant.file ? 'passes' : verdict}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(problems ? `\n${problems} problem(s)` : '\nEvery broken rule was caught.');
  process.exitCode = problems ? 1 : 0;
}

export async function cleanUp(copies) {
  await stopAll();
  rmSync(copies, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  rmSync(output, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
