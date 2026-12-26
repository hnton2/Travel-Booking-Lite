// The one command that decides whether test work is done. Writes .gate/result.json,
// which commit-guard.mjs and the final report rely on, and a log per step.
//
//   npm run gate             everything; needed before committing
//   npm run gate -- --quick  no unit tests, stability or mutation; while working
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedFiles, fingerprint, GATE_DIR, GATE_RESULT, git, ROOT } from './fingerprint.mjs';

// Left over from another run, these would test something else than this code.
for (const name of ['E2E_EXTERNAL_STACK', 'E2E_MUTANT', 'E2E_PORT_BASE', 'E2E_WEB_PORT']) delete process.env[name];

const full = !process.argv.includes('--quick');
const SUMMARY = join(GATE_DIR, 'summary.json');
rmSync(GATE_DIR, { recursive: true, force: true });
mkdirSync(GATE_DIR, { recursive: true });

const before = fingerprint();
const started = Date.now();
const steps = [];

function step(name, command, { cwd = 'e2e', env = {} } = {}) {
  return new Promise((done) => {
    const from = Date.now();
    const log = createWriteStream(join(GATE_DIR, `${name}.log`));
    const child = spawn(command, { cwd: join(ROOT, cwd), env: { ...process.env, ...env }, shell: true });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        output += chunk;
        log.write(chunk);
      });
    }
    child.on('close', (code) => {
      log.end();
      const seconds = Math.round((Date.now() - from) / 1000);
      steps.push({ name, passed: code === 0, seconds });
      console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${name} (${seconds}s)`);
      if (code !== 0) console.log(`${output.trimEnd().split('\n').slice(-40).join('\n')}\n  full log: e2e/.gate/${name}.log`);
      done(code === 0);
    });
  });
}
const all = async (...pending) => (await Promise.all(pending)).every(Boolean);

function skip(name, reason) {
  steps.push({ name, skipped: reason });
  console.log(`SKIP ${name}: ${reason}`);
  return true;
}

/** Repeats the tests this branch touched: new tests are where flakiness starts. */
async function stability() {
  // Compared with main, so that work committed earlier on the branch counts too.
  const changed = changedFiles(git('merge-base', 'origin/main', 'HEAD')).filter((file) => existsSync(join(ROOT, file)));
  const touched = (pattern) => changed.filter((file) => pattern.test(file));
  const support = touched(/^e2e\/(tests\/support\/|stack\/(database|fault-proxy)|playwright\.config)/).length > 0;
  const specs = support ? ['tests/api'] : touched(/^e2e\/tests\/api\/.*\.spec\.ts$/).map((file) => file.slice('e2e/'.length));
  const allBdd = support || touched(/^e2e\/tests\/bdd\/steps\//).length > 0;
  const tags = touched(/\.feature$/).flatMap((file) => readFileSync(join(ROOT, file), 'utf8').match(/@[A-Z]+-\d{2}\b/g) ?? []);

  const repeat = (args) => `npx playwright test ${args} --reporter=line`;
  const api = specs.length
    ? await step('stability-api', repeat(`${specs.join(' ')} --project=api --repeat-each=5`))
    : skip('stability-api', 'no API test or support code changed on this branch');
  const bdd = allBdd
    ? await step('stability-bdd', repeat('--project=bdd --repeat-each=3'))
    : tags.length
      ? await step('stability-bdd', repeat(`--project=bdd --grep "${tags.join('|')}" --repeat-each=5`))
      : skip('stability-bdd', 'no scenario, step or support code changed on this branch');
  return api && bdd;
}

let passed = await all(step('rules', 'npm run check:rules'), step('types', 'npm run types'));
if (passed) passed = await step('build', 'npm run build:apps');
if (passed) passed = await step('suite', 'npm test', { env: { E2E_COVERAGE: 'enforce', E2E_SUMMARY: SUMMARY } });
if (passed && full) {
  passed = await all(step('unit-backend', 'npm test', { cwd: 'backend' }), step('unit-frontend', 'npm test', { cwd: 'frontend' }));
}
if (passed && full) passed = await stability();
if (passed && full) passed = await step('mutation-api', 'npm run test:mutation:api');
if (passed && full) passed = await step('mutation-web', 'npm run test:mutation:web');

// What an earlier failure or --quick kept from running.
for (const name of ['build', 'suite', 'unit-backend', 'unit-frontend', 'stability-api', 'stability-bdd', 'mutation-api', 'mutation-web']) {
  if (!steps.some((done) => done.name === name)) skip(name, passed ? '--quick' : 'an earlier step failed');
}

const after = fingerprint();
if (after !== before) {
  passed = false;
  console.log('FAIL code changed while the gate was running: run it again');
}
const caught = (name) => {
  const log = join(GATE_DIR, `${name}.log`);
  return existsSync(log) ? (readFileSync(log, 'utf8').match(/^ok .*caught by/gm) ?? []).length : null;
};
const result = {
  passed,
  full,
  database: process.env.E2E_DB ?? 'pglite',
  fingerprint: after,
  branch: git('branch', '--show-current'),
  finishedAt: new Date().toISOString(),
  seconds: Math.round((Date.now() - started) / 1000),
  steps,
  ...(existsSync(SUMMARY) ? JSON.parse(readFileSync(SUMMARY, 'utf8')) : {}),
  mutantsCaught: { api: caught('mutation-api'), web: caught('mutation-web') },
};
writeFileSync(GATE_RESULT, JSON.stringify(result, null, 2));
console.log(`\nGATE ${passed ? 'PASSED' : 'FAILED'}${full ? '' : ' (quick: not enough to commit)'} in ${result.seconds}s -> e2e/.gate/result.json`);
process.exitCode = passed ? 0 : 1;
