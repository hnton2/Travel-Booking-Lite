#!/usr/bin/env node
// Measures whether the model picks the right tool with the right arguments, on questions.json.
//
//   node mcp/evals/run.mjs [--runs 2] [--model sonnet] [--variants clear,vague]
//
// "vague" is the same server with every tool description replaced by "Lấy dữ liệu", to see
// what the descriptions are worth. The server is read-only here, so a cancel call is refused
// and no booking changes. Needs local Supabase and a built API (npm run db:start, npm run
// build). Real, billed `claude -p` sessions: about $0.015 per question with Sonnet.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ask, BACKEND, redact, SERVER, startApi } from './lib.mjs';

const { values } = parseArgs({
  options: {
    runs: { type: 'string', default: '2' },
    model: { type: 'string', default: 'sonnet' },
    variants: { type: 'string', default: 'clear,vague' },
    concurrency: { type: 'string', default: '10' },
  },
});
const HERE = import.meta.dirname;
const questions = JSON.parse(
  readFileSync(join(HERE, 'questions.json'), 'utf8'),
);

const plain = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function sameArgs(actual, expected) {
  if (expected === 'any') return true;
  // `limit` never changes which hotels are right, only how many come back.
  const { limit: _, ...rest } = actual;
  const names = new Set([...Object.keys(rest), ...Object.keys(expected)]);
  return [...names].every((name) => {
    const [got, want] = [rest[name], expected[name]];
    if (got === undefined || want === undefined) return false;
    // The API finds a city by any part of its name, ignoring accents.
    if (name === 'city') return plain(got) && plain(want).includes(plain(got));
    // "dưới 1 triệu" may be sent as 1000000 or 999999.
    if (name === 'maxPrice') return got === want || got === want - 1;
    return got === want;
  });
}

function grade(question, calls) {
  const left = [...question.calls];
  const extra = [];
  for (const call of calls) {
    const match = left.findIndex(
      ([name, args]) => name === call.name && sameArgs(call.input, args),
    );
    if (match >= 0) left.splice(match, 1);
    else if (!question.alsoOk?.includes(call.name)) extra.push(call);
  }
  const wanted = question.calls.map(([name]) => name);
  const used = calls
    .map((call) => call.name)
    .filter((name) => !question.alsoOk?.includes(name));
  return {
    toolOk:
      wanted.every((name) => used.includes(name)) &&
      used.every((name) => wanted.includes(name)),
    ok: left.length === 0 && extra.length === 0,
  };
}

const variants = values.variants.split(',');
const vagueServer = join(BACKEND, 'mcp/.vague-server.ts');
if (variants.includes('vague')) {
  let replaced = 0;
  const source = readFileSync(SERVER, 'utf8').replace(
    /(registerTool\([\s\S]*?description:\s*)'[^']*'/g,
    (_, before) => (replaced++, `${before}'Lấy dữ liệu'`),
  );
  if (replaced !== 3)
    throw new Error(`Replaced ${replaced} descriptions, not 3`);
  writeFileSync(vagueServer, source);
}

const api = await startApi();
const results = [];
try {
  const jobs = Array.from(
    { length: Number(values.runs) },
    (_, run) => run + 1,
  ).flatMap((run) =>
    questions.flatMap((question) =>
      variants.map((variant) => ({ run, question, variant })),
    ),
  );
  await Promise.all(
    Array.from({ length: Number(values.concurrency) }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const { run, question, variant } = job;
        const session = await ask(question.q, {
          model: values.model,
          server: variant === 'vague' ? vagueServer : SERVER,
          env: { TRAVELMATE_API_URL: api.url },
        });
        if (!session.tools.includes('get_booking'))
          throw new Error('The MCP server was not connected');
        results.push({
          id: question.id,
          variant,
          run,
          ...grade(question, session.calls),
          calls: session.calls.map(({ name, input, result }) => ({
            name,
            input,
            is_error: result?.is_error ?? null,
          })),
          answer: session.answer,
          leaked: session.raw.includes(api.secret),
          model: session.model,
          cost: session.cost,
        });
      }
    }),
  );
} finally {
  api.stop();
  rmSync(vagueServer, { force: true });
}

results.sort((a, b) =>
  `${a.variant}${a.id}${a.run}`.localeCompare(
    `${b.variant}${b.id}${b.run}`,
    'en',
    { numeric: true },
  ),
);
const summary = Object.fromEntries(
  variants.map((variant) => {
    const rows = results.filter((r) => r.variant === variant);
    return [
      variant,
      {
        total: rows.length,
        toolOk: rows.filter((r) => r.toolOk).length,
        ok: rows.filter((r) => r.ok).length,
        cost: Math.round(rows.reduce((sum, r) => sum + r.cost, 0) * 100) / 100,
      },
    ];
  }),
);
const report = {
  date: new Date().toISOString().slice(0, 10),
  model: results[0].model,
  runs: Number(values.runs),
  summary,
  secretInAnyTrace: results.some((r) => r.leaked),
  results,
};
writeFileSync(
  join(HERE, 'results.json'),
  redact(`${JSON.stringify(report, null, 2)}\n`),
);
console.log(summary, 'secret in a trace:', report.secretInAnyTrace);
for (const r of results.filter((x) => !x.ok))
  console.log(
    `✗ ${r.variant} ${r.id} run ${r.run}: ${questions.find((q) => q.id === r.id).q} → ${JSON.stringify(r.calls)}`,
  );
