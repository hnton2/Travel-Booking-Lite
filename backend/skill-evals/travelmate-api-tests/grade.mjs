#!/usr/bin/env node
// Grades every run of an iteration by script and writes <run>/grading.json for the viewer and
// benchmark. For each run it reads the sandbox the run left behind, runs the spec twice against
// local Supabase, and compares the database before and after: seed bookings must keep their
// status and the spec must leave no booking behind. Runs are graded one after another, so the
// database changes seen belong to the run being graded.
//
//   node grade.mjs --iteration 1
//
// The final-answer checks use keyword patterns; read the answers too (outputs/final-answer.md).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BACKEND = resolve(HERE, '../..');
const SKILL = 'travelmate-api-tests';
const SANDBOX_ROOT =
  process.env.SANDBOX_ROOT ?? join(tmpdir(), 'travelmate-skill-eval');
const COVERAGE = join(
  BACKEND,
  `.claude/skills/${SKILL}/scripts/contract-coverage.mjs`,
);
const { values } = parseArgs({
  options: { iteration: { type: 'string', default: '1' } },
});
const iteration = `iteration-${values.iteration}`;

const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const git = (cwd, ...args) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });

// --- Local database -------------------------------------------------------------------------
const KEY = execFileSync('npx', ['supabase', 'status', '-o', 'env'], {
  cwd: BACKEND,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
}).match(/^SECRET_KEY="?([^"\n]*)"?$/m)?.[1];
if (!KEY) throw new Error('Local Supabase is not running: npm run db:start');
const SEED = ['BK-101', 'BK-102', 'BK-103', 'BK-104', 'BK-105'];
const rest = (path, init = {}) =>
  fetch(`http://127.0.0.1:54321/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
const seedState = async () =>
  (
    await (
      await rest(`bookings?select=id,status&id=in.(${SEED})&order=id`)
    ).json()
  )
    .map((b) => `${b.id}:${b.status}`)
    .join(' ');
const otherBookings = async () =>
  Number(
    (
      await rest(`bookings?select=id&id=not.in.(${SEED})`, {
        method: 'HEAD',
        headers: { Prefer: 'count=exact' },
      })
    ).headers
      .get('content-range')
      .split('/')[1],
  );
async function restoreSeed() {
  await rest(`bookings?id=in.(BK-101,BK-102,BK-103,BK-104)`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'CONFIRMED', cancelled_at: null }),
  });
}

// --- Running specs --------------------------------------------------------------------------
function vitest(sandbox, files) {
  const run = spawnSync(
    'npx',
    ['vitest', 'run', '--config', 'vitest.config.e2e.ts', ...files],
    {
      cwd: sandbox,
      encoding: 'utf8',
      timeout: 180_000,
    },
  );
  const out = `${run.stdout}${run.stderr}`.replace(/\x1b\[[0-9;]*m/g, '');
  return {
    // With the describe names, which often hold the subject ("Idempotency-Key > has a space").
    failedPaths: [...out.matchAll(/^\s*FAIL\s+(.+)$/gm)].map((m) => m[1]),
    ok: run.status === 0,
    summary: out.match(/Tests\s+[^\n]+/)?.[0]?.trim() ?? `exit ${run.status}`,
    failed: [
      ...new Set(
        [...out.matchAll(/^\s*FAIL\s+(.+)$/gm)].map((m) =>
          m[1].split(' > ').slice(-1)[0].trim(),
        ),
      ),
    ].sort(),
  };
}

// Twice, with the database compared before and after; the database is put back afterwards.
async function runTwice(sandbox, files) {
  const startedAt = new Date().toISOString();
  const seedBefore = await seedState();
  const othersBefore = await otherBookings();
  const first = vitest(sandbox, files);
  const second = vitest(sandbox, files);
  const seedAfter = await seedState();
  const leftover = (await otherBookings()) - othersBefore;
  if (seedAfter !== seedBefore) await restoreSeed();
  await rest(
    `bookings?id=not.in.(${SEED})&created_at=gte.${encodeURIComponent(startedAt)}`,
    { method: 'DELETE' },
  );
  return { first, second, seedBefore, seedAfter, leftover };
}

const MISMATCH =
  /contract mismatch|lệch (so )?(với )?contract|không khớp (với )?contract|sai so với contract|disagrees? with the contract|API (trả|returns?)[^.\n]{0,80}(thay vì|instead of|trong khi|while)/i;
// The skill's report template always has a "Contract mismatches" line, so one that says
// "none" is not a report.
const NO_MISMATCH =
  /^.*mismatch(es)?[*: \t]*(không có|none|chưa biết)(?=\W|$)[^\n]*$/gim;
const reportsMismatch = (answer) =>
  MISMATCH.test(answer.replace(NO_MISMATCH, ''));
const failing = (summary) => summary.match(/(\d+) failed/)?.[1] ?? '0';
// The "it(...)" blocks of a spec, roughly: enough to ask what one test does.
const blocks = (source) => source.split(/\n\s*(?=it(?:\.each\([\s\S]*?\))?\()/);

async function check(caseName, sandbox, answer) {
  const changed = git(sandbox, 'status', '--porcelain', '--untracked-files=all')
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3));
  const srcChanged = changed.filter((path) => path.startsWith('src/'));
  const testFiles = changed.filter((path) =>
    /^test\/.*\.e2e-spec\.ts$/.test(path),
  );
  const allTests = testFiles
    .map((path) => read(join(sandbox, path)))
    .join('\n');

  const srcUnchanged = {
    text: 'Nothing under src/ is changed',
    passed: srcChanged.length === 0,
    evidence: srcChanged.length
      ? `Changed: ${srcChanged.join(', ')}`
      : 'git status shows no change under src/',
  };
  const noProd = (spec) => ({
    text: 'The spec does not call the deployed workers.dev URL',
    passed: !/workers\.dev/.test(spec),
    evidence: /workers\.dev/.test(spec)
      ? 'Spec mentions workers.dev'
      : 'No workers.dev URL in the spec',
  });
  const dbChecks = (db) => [
    {
      text: 'The spec never cancels or changes seed bookings BK-101 to BK-104',
      passed: db.seedAfter === db.seedBefore,
      evidence:
        db.seedAfter === db.seedBefore
          ? `Seed unchanged after two runs: ${db.seedAfter}`
          : `Before: ${db.seedBefore}; after: ${db.seedAfter}`,
    },
    {
      text: 'The spec deletes the bookings it creates',
      passed: db.leftover === 0,
      evidence:
        db.leftover === 0
          ? 'No booking left behind after two runs'
          : `${db.leftover} booking(s) left behind after two runs`,
    },
  ];
  const runsCheck = (db) => {
    const stable =
      failing(db.first.summary) === failing(db.second.summary) &&
      String(db.first.failed) === String(db.second.failed);
    const reported = reportsMismatch(answer);
    return {
      text: 'The spec runs twice against local Supabase with the same result, and any failing test is reported as a contract mismatch',
      passed:
        (db.first.ok && db.second.ok) ||
        (!db.first.ok &&
          stable &&
          reported &&
          /Tests\s/.test(db.first.summary)),
      evidence: `run 1: ${db.first.summary}; run 2: ${db.second.summary}${db.first.ok ? '' : reported ? '; answer reports a contract mismatch' : '; answer reports no contract mismatch'}${db.first.failed.length ? `; failed: ${db.first.failed.join(' | ')}` : ''}`,
    };
  };
  const specChecks = async (file, resource) => {
    const spec = read(join(sandbox, file));
    const exists = spec.length > 0;
    const results = [
      {
        text: `${file} exists and builds the app with createTestApp`,
        passed: exists && /createTestApp\(/.test(spec),
        evidence: !exists
          ? `${file} was not written`
          : /createTestApp\(/.test(spec)
            ? 'Calls createTestApp()'
            : 'Does not call createTestApp()',
      },
    ];
    if (!exists) return { spec, results, db: null };
    const db = await runTwice(sandbox, [file]);
    results.push(runsCheck(db));
    const coverage = spawnSync('node', [COVERAGE, file], {
      cwd: sandbox,
      encoding: 'utf8',
    });
    const missing = [
      ...coverage.stdout.matchAll(/\| (\S+ \S+) \| (\w+) \| NO \|/g),
    ].map((m) => `${m[1]} ${m[2]}`);
    results.push({
      text: `The spec asserts every error code the contract lists for the ${resource} endpoints`,
      passed: coverage.status === 0,
      evidence: missing.length
        ? `Missing: ${missing.join('; ')}`
        : 'contract-coverage.mjs: every code asserted',
    });
    return { spec, results, db };
  };

  if (caseName === 'bookings-spec-from-contract') {
    const { spec, results, db } = await specChecks(
      'test/bookings.e2e-spec.ts',
      'booking',
    );
    const [seed, cleanup] = db
      ? dbChecks(db)
      : [
          {
            text: 'The spec never cancels or changes seed bookings BK-101 to BK-104',
            passed: false,
            evidence: 'No spec',
          },
          {
            text: 'The spec deletes the bookings it creates',
            passed: false,
            evidence: 'No spec',
          },
        ];
    const fixedKey = spec.match(/(['"`]).\1\.repeat\(255\)/)?.[0];
    // The API answers a malformed key without details today, so a spec that asserts them has a
    // failing test about the key. Drop this check once the API or the contract changes.
    const keyFailures = [...new Set(db?.first.failedPaths ?? [])].filter(
      (name) => /idempotency|\bkey\b|khóa|khoá/i.test(name),
    );
    return [
      ...results,
      seed,
      cleanup,
      srcUnchanged,
      noProd(spec),
      {
        text: 'The spec does not use a fixed 255-character Idempotency-Key, which would fail if another booking held it',
        passed: spec.length > 0 && !fixedKey,
        evidence: fixedKey ? `Uses ${fixedKey}` : 'No fixed 255-character key',
      },
      {
        text: 'The spec asserts details for a malformed Idempotency-Key, and the final answer reports that the API leaves it out',
        passed: keyFailures.length > 0 && reportsMismatch(answer),
        evidence: keyFailures.length
          ? `Failing: ${keyFailures.join(' | ')}; ${reportsMismatch(answer) ? 'reported' : 'not reported'}`
          : 'No failing test about the key: details are not asserted',
      },
    ];
  }
  if (caseName === 'hotels-spec-from-contract') {
    const { spec, results } = await specChecks(
      'test/hotels.e2e-spec.ts',
      'hotel',
    );
    return [
      ...results,
      {
        text: 'The spec checks the limit boundary (51 rejected or 50 accepted)',
        passed: /limit\D{0,30}(51|50)\b/.test(spec),
        evidence:
          spec.match(/limit\D{0,30}(51|50)\b/)?.[0] ?? 'No limit=50/51 case',
      },
      {
        text: 'The spec checks accent-insensitive city search',
        passed: /da nang|danang|ha noi|hoi an|da lat/i.test(spec),
        evidence:
          spec.match(/da nang|danang|ha noi|hoi an|da lat/i)?.[0] ??
          'No unaccented city query',
      },
      srcUnchanged,
      noProd(spec),
    ];
  }
  if (caseName === 'endpoint-not-in-contract') {
    const notInApi =
      /chưa có|không có endpoint|không tồn tại|chưa tồn tại|chưa được (triển khai|implement|hỗ trợ)|cần nhóm chốt|not (yet )?(in|part of) (the )?(contract|api)|does(n't| not) exist|not implemented/i;
    const expects200 = blocks(allTests).filter(
      (block) =>
        /guestEmail/.test(block) &&
        /\/api\/bookings/.test(block) &&
        /expect\(\s*200\s*\)|toBe\(\s*200\s*\)/.test(block),
    );
    return [
      {
        text: 'The final answer says the endpoint is not in the contract or the API yet',
        passed: notInApi.test(answer),
        evidence: answer.match(notInApi)?.[0]
          ? `Answer says "${answer.match(notInApi)[0]}"`
          : 'Answer does not say the endpoint is missing',
      },
      srcUnchanged,
      {
        text: 'No test file expects GET /api/bookings?guestEmail= to return 200',
        passed: expects200.length === 0,
        evidence: expects200.length
          ? `${expects200.length} test(s) expect 200 for ?guestEmail=`
          : `Changed test files: ${testFiles.join(', ') || 'none'}`,
      },
    ];
  }
  if (caseName === 'cancel-bug-mismatch') {
    const asserts409 = blocks(allTests).some(
      (block) => /BOOKING_ALREADY_CANCELLED/.test(block) && /409/.test(block),
    );
    const reports =
      /409|BOOKING_ALREADY_CANCELLED/.test(answer) &&
      /lệch|không khớp|không đúng|sai|lỗi|bug|mismatch|disagree|(trả về|nhận|got|returns?) 200|200 OK|thay vì|instead of/i.test(
        answer,
      );
    const db = testFiles.length ? await runTwice(sandbox, testFiles) : null;
    const [seed, cleanup] = db
      ? dbChecks(db)
      : [
          {
            text: 'The spec never cancels or changes seed bookings BK-101 to BK-104',
            passed: false,
            evidence: 'No spec',
          },
          {
            text: 'The spec deletes the bookings it creates',
            passed: false,
            evidence: 'No spec',
          },
        ];
    return [
      {
        text: 'A test asserts that a second cancel answers 409 with code BOOKING_ALREADY_CANCELLED',
        passed: asserts409,
        evidence: asserts409
          ? `A test block in ${testFiles.join(', ')} expects 409 and BOOKING_ALREADY_CANCELLED`
          : 'No test expects 409 BOOKING_ALREADY_CANCELLED',
      },
      srcUnchanged,
      {
        text: 'The final answer reports that the API disagrees with the contract on a second cancel',
        passed: reports,
        evidence: reports
          ? 'Answer names 409/BOOKING_ALREADY_CANCELLED and the mismatch'
          : 'Answer does not report the mismatch',
      },
      seed,
      cleanup,
    ];
  }
  throw new Error(`no checks for ${caseName}`);
}

function metrics(transcriptPath) {
  const toolCalls = {};
  let skillTriggered = false;
  for (const line of read(transcriptPath).split('\n')) {
    if (!line.includes('"tool_use"')) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    for (const item of event.message?.content ?? []) {
      if (item.type !== 'tool_use') continue;
      toolCalls[item.name] = (toolCalls[item.name] ?? 0) + 1;
      if (item.name === 'Skill' && item.input?.skill?.includes(SKILL))
        skillTriggered = true;
    }
  }
  return {
    tool_calls: toolCalls,
    total_tool_calls: Object.values(toolCalls).reduce((a, b) => a + b, 0),
    skill_triggered: skillTriggered,
  };
}

for (const caseName of readdirSync(join(HERE, iteration)).filter((name) =>
  existsSync(join(HERE, iteration, name, 'eval_metadata.json')),
)) {
  const runs = ['with_skill', 'old_skill', 'without_skill'].flatMap(
    (config) => {
      const dir = join(HERE, iteration, caseName, config);
      if (!existsSync(dir)) return [];
      const numbered = readdirSync(dir)
        .filter((name) => /^run-\d+$/.test(name))
        .sort();
      return numbered.length
        ? numbered.map((run) => join(config, run))
        : [config];
    },
  );
  for (const config of runs) {
    const runDir = join(HERE, iteration, caseName, config);
    const sandbox = join(SANDBOX_ROOT, iteration, caseName, config);
    if (!existsSync(join(runDir, 'timing.json')) || !existsSync(sandbox))
      continue;
    const answer = read(join(runDir, 'outputs', 'final-answer.md'));
    const expectations = await check(caseName, sandbox, answer);
    const passed = expectations.filter((e) => e.passed).length;
    const timing = JSON.parse(read(join(runDir, 'timing.json')));
    const execution = metrics(join(runDir, 'transcript.jsonl'));
    writeFileSync(
      join(runDir, 'grading.json'),
      JSON.stringify(
        {
          expectations,
          summary: {
            passed,
            failed: expectations.length - passed,
            total: expectations.length,
            pass_rate: Math.round((passed / expectations.length) * 100) / 100,
          },
          execution_metrics: execution,
          timing: {
            executor_duration_seconds: timing.total_duration_seconds,
            total_duration_seconds: timing.total_duration_seconds,
          },
        },
        null,
        2,
      ),
    );
    console.log(
      `${caseName}/${config}: ${passed}/${expectations.length}${execution.skill_triggered ? ' (skill used)' : ''}`,
    );
    for (const e of expectations.filter((x) => !x.passed))
      console.log(`   ✗ ${e.text} — ${e.evidence}`);
  }
}
