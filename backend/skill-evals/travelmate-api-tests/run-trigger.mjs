#!/usr/bin/env node
// Trigger test: does Claude Code load the skill for prompts that need it, and only those?
//
//   node run-trigger.mjs [--model sonnet] [--runs 3] [--concurrency 8] [--out trigger-results.json]
//
// Each prompt runs in a copy of backend/ with the skill installed beside the project's other
// skills, in default permission mode (nothing can write or run commands). A run counts as
// triggered when the session calls the Skill tool for travelmate-api-tests; it is stopped as
// soon as that happens, after 4 other tool calls, or after 90 seconds.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = 'travelmate-api-tests';
const SANDBOX = join(
  process.env.SANDBOX_ROOT ?? join(tmpdir(), 'travelmate-skill-eval'),
  'trigger',
);
const CLAUDE = process.env.CLAUDE_BIN ?? 'claude';
const { values } = parseArgs({
  options: {
    model: { type: 'string', default: 'sonnet' },
    runs: { type: 'string', default: '3' },
    concurrency: { type: 'string', default: '8' },
    out: { type: 'string', default: 'trigger-results.json' },
  },
});

const queries = JSON.parse(
  readFileSync(join(HERE, 'trigger-queries.json'), 'utf8'),
);
execFileSync(join(HERE, 'sandbox.sh'), [SANDBOX, 'trigger', 'with_skill'], {
  stdio: 'inherit',
});

function runOnce(query) {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.MCP_CONNECTION_NONBLOCKING;
  const child = spawn(
    CLAUDE,
    [
      '-p',
      query,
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
      'default',
      '--max-budget-usd',
      '1',
    ],
    { cwd: SANDBOX, env, stdio: ['ignore', 'pipe', 'ignore'] },
  );

  return new Promise((done) => {
    let buffer = '';
    let otherCalls = 0;
    const skills = [];
    const finish = (triggered) => {
      clearTimeout(timer);
      child.kill('SIGTERM');
      done({ triggered, skills_called: skills, other_tool_calls: otherCalls });
    };
    const timer = setTimeout(() => finish(false), 90_000);
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let newline;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (event.type === 'result') return finish(false);
        for (const item of event.message?.content ?? []) {
          if (item.type !== 'tool_use') continue;
          if (item.name === 'Skill') {
            skills.push(item.input?.skill);
            if (String(item.input?.skill).includes(SKILL)) return finish(true);
          } else if (++otherCalls >= 4) {
            return finish(false);
          }
        }
      }
    });
    child.on('close', () => finish(false));
  });
}

// A small pool: every (query, run) pair, at most `concurrency` at a time.
const jobs = queries.flatMap((item, index) =>
  Array.from({ length: Number(values.runs) }, () => index),
);
const outcomes = queries.map(() => []);
let next = 0;
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    while (next < jobs.length) {
      const index = jobs[next++];
      outcomes[index].push(await runOnce(queries[index].query));
      process.stderr.write('.');
    }
  }),
);
process.stderr.write('\n');

const results = queries.map((item, i) => {
  const triggers = outcomes[i].filter((o) => o.triggered).length;
  const rate = triggers / outcomes[i].length;
  const predicted = rate >= 0.5;
  return {
    ...item,
    triggers,
    runs: outcomes[i].length,
    trigger_rate: Math.round(rate * 100) / 100,
    pass: predicted === item.should_trigger,
    other_skills: [
      ...new Set(
        outcomes[i]
          .flatMap((o) => o.skills_called)
          .filter((s) => s && !s.includes(SKILL)),
      ),
    ],
  };
});
const tp = results.filter((r) => r.should_trigger && r.pass).length;
const fn = results.filter((r) => r.should_trigger && !r.pass).length;
const fp = results.filter((r) => !r.should_trigger && !r.pass).length;
const tn = results.filter((r) => !r.should_trigger && r.pass).length;
const summary = {
  model: values.model,
  runs_per_query: Number(values.runs),
  queries: results.length,
  passed: tp + tn,
  precision: tp + fp ? Math.round((tp / (tp + fp)) * 100) / 100 : null,
  recall: tp + fn ? Math.round((tp / (tp + fn)) * 100) / 100 : null,
  confusion: { tp, fn, fp, tn },
  description: readFileSync(
    join(HERE, `../../.claude/skills/${SKILL}/SKILL.md`),
    'utf8',
  )
    .match(/description: >-\n([\s\S]*?)\n[a-z-]+:/)?.[1]
    .replace(/\s+/g, ' ')
    .trim(),
};
writeFileSync(
  join(HERE, values.out),
  JSON.stringify({ summary, results }, null, 2),
);
console.log(JSON.stringify(summary, null, 2));
for (const r of results)
  console.log(
    `${r.pass ? 'PASS' : 'FAIL'} ${r.triggers}/${r.runs} want=${r.should_trigger} ${r.other_skills.join(',')} | ${r.query.slice(0, 80)}`,
  );
