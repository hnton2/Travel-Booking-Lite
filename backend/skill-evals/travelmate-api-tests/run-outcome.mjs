#!/usr/bin/env node
// Runs each outcome case with and without the skill, each in its own copy of backend/.
//
//   node run-outcome.mjs --iteration 1 [--model sonnet] [--cases a,b] [--configs with_skill]
//
// Needs local Supabase running (npm run db:start). Runs are real, billed `claude -p` sessions.
// Writes <iteration>/<case>/<config>/{transcript.jsonl,timing.json,outputs/} next to this file;
// the sandboxes go to $SANDBOX_ROOT (default: the system temp folder) and grade.mjs reads them.
import { execFileSync, spawn } from 'node:child_process';
import {
  createWriteStream,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = 'travelmate-api-tests';
const CASES_DIR = resolve(HERE, `../../.claude/skills/${SKILL}/evals`);
const SANDBOX_ROOT =
  process.env.SANDBOX_ROOT ?? join(tmpdir(), 'travelmate-skill-eval');
const CLAUDE = process.env.CLAUDE_BIN ?? 'claude';
const TIMEOUT_MS = 15 * 60_000;

// Same tools for both configurations. Nothing that can stop, reset or reach past the local stack.
const ALLOWED_TOOLS = [
  'Read',
  'Glob',
  'Grep',
  'Write',
  'Edit',
  'Skill',
  'TodoWrite',
  'Bash(npx vitest run:*)',
  'Bash(npm run test:e2e:*)',
  'Bash(npx tsc:*)',
  `Bash(node .claude/skills/${SKILL}/scripts/contract-coverage.mjs:*)`,
  'Bash(ls:*)',
  'Bash(cat:*)',
  'Bash(git diff:*)',
  'Bash(git status:*)',
  'Bash(npm run db:status:*)',
  'Bash(npx prettier:*)',
  'Bash(npm run lint:*)',
];

const { values } = parseArgs({
  options: {
    iteration: { type: 'string', default: '1' },
    model: { type: 'string', default: 'sonnet' },
    cases: { type: 'string' },
    configs: { type: 'string', default: 'with_skill,without_skill' },
    runs: { type: 'string', default: '1' },
    concurrency: { type: 'string', default: '8' },
  },
});

const casePrompt = (name) =>
  readFileSync(join(CASES_DIR, name, 'prompt.md'), 'utf8')
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .trim();

function runOne(caseName, config, run) {
  const iteration = `iteration-${values.iteration}`;
  // With more than one run per configuration, each gets its own run-N folder.
  const leaf = Number(values.runs) > 1 ? join(config, `run-${run}`) : config;
  const sandbox = join(SANDBOX_ROOT, iteration, caseName, leaf);
  const runDir = join(HERE, iteration, caseName, leaf);
  mkdirSync(join(runDir, 'outputs'), { recursive: true });
  execFileSync(join(HERE, 'sandbox.sh'), [sandbox, caseName, config], {
    stdio: 'ignore',
  });

  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.MCP_CONNECTION_NONBLOCKING;
  const args = [
    '-p',
    casePrompt(caseName),
    '--model',
    values.model,
    '--output-format',
    'stream-json',
    '--verbose',
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--no-session-persistence',
    '--permission-mode',
    'acceptEdits',
    '--max-budget-usd',
    '5',
    '--allowedTools',
    ...ALLOWED_TOOLS,
  ];

  const started = Date.now();
  return new Promise((done) => {
    const child = spawn(CLAUDE, args, {
      cwd: sandbox,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const transcript = createWriteStream(join(runDir, 'transcript.jsonl'));
    child.stdout.pipe(transcript);
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const timer = setTimeout(() => child.kill('SIGTERM'), TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      transcript.end(() => {
        const events = readFileSync(join(runDir, 'transcript.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .flatMap((line) => {
            try {
              return [JSON.parse(line)];
            } catch {
              return [];
            }
          });
        const result = events.findLast((e) => e.type === 'result') ?? {};
        const usage = result.usage ?? {};
        const tokens = [
          'input_tokens',
          'output_tokens',
          'cache_read_input_tokens',
          'cache_creation_input_tokens',
        ].reduce((sum, key) => sum + (usage[key] ?? 0), 0);
        const durationMs = result.duration_ms ?? Date.now() - started;
        writeFileSync(
          join(runDir, 'timing.json'),
          JSON.stringify(
            {
              total_tokens: tokens,
              duration_ms: durationMs,
              total_duration_seconds: Math.round(durationMs / 100) / 10,
              cost_usd: result.total_cost_usd ?? null,
              num_turns: result.num_turns ?? null,
              exit_code: code,
              model: values.model,
            },
            null,
            2,
          ),
        );
        writeFileSync(
          join(runDir, 'outputs', 'final-answer.md'),
          result.result ?? `(no result; exit ${code})\n${stderr}`,
        );
        // What the agent changed, including new files.
        execFileSync('git', ['-C', sandbox, 'add', '-A', '-N']);
        writeFileSync(
          join(runDir, 'outputs', 'changes.diff'),
          execFileSync(
            'git',
            ['-C', sandbox, 'diff', 'HEAD', '--', '.', ':!node_modules'],
            { maxBuffer: 1 << 26 },
          ),
        );
        console.log(
          `${caseName}/${leaf}: exit ${code}, ${Math.round(durationMs / 1000)}s, $${result.total_cost_usd ?? '?'}`,
        );
        done();
      });
    });
  });
}

const cases = values.cases?.split(',') ?? readdirSync(CASES_DIR);
const configs = values.configs.split(',');
for (const name of cases) {
  const dir = join(HERE, `iteration-${values.iteration}`, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'eval_metadata.json'),
    JSON.stringify(
      {
        eval_name: name,
        prompt: casePrompt(name),
        assertions: readdirSync(join(CASES_DIR, name, 'graders'))
          .sort()
          .map((file) =>
            readFileSync(join(CASES_DIR, name, 'graders', file), 'utf8')
              .replace(/^---\n[\s\S]*?\n---\n/, '')
              .trim(),
          ),
      },
      null,
      2,
    ),
  );
}
// Interleaved, so with and without the skill run side by side under the same conditions.
const runNumbers = Array.from({ length: Number(values.runs) }, (_, i) => i + 1);
const jobs = runNumbers.flatMap((run) =>
  cases.flatMap((name) => configs.map((config) => [name, config, run])),
);
let next = 0;
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    while (next < jobs.length) await runOne(...jobs[next++]);
  }),
);
