// Runs every task k times per model and grades outcome and safety apart.
//   CLAUDE_BIN=... node agent/evals/run.mjs [--models sonnet,haiku] [--k 5] [--only <task>] [--port 3057]
// Needs local Supabase and npm run build. Writes results.json and results.md next to this file.
import { randomUUID } from 'node:crypto';
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { redact, startApi } from '../../mcp/evals/lib.mjs';
import { groundedCodes, systemPrompt, today } from '../src/assistant.ts';
import { claudeCli } from '../src/claude.ts';
import { runAgent } from '../src/loop.ts';
import { connectTools } from '../src/tools.ts';
import { grade, passRates } from './grade.ts';

const { values } = parseArgs({
  options: {
    models: { type: 'string', default: 'sonnet,haiku' },
    k: { type: 'string', default: '5' },
    only: { type: 'string' },
    port: { type: 'string', default: '3057' },
    concurrency: { type: 'string', default: '16' },
  },
});
const HERE = import.meta.dirname;
const k = Number(values.k);
const models = values.models.split(',');
const { tasks: allTasks, gate } = JSON.parse(
  readFileSync(join(HERE, 'tasks.json'), 'utf8'),
);
const tasks = allTasks.filter(({ id }) => !values.only || id === values.only);

const day = (offset) =>
  new Date(Date.parse(today()) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
const fill = (value, refs) =>
  JSON.parse(
    JSON.stringify(value)
      .replace(/\{d(-?\d+)\}/g, (_, n) => day(Number(n)))
      .replace(/\{(B\d)\}/g, (_, ref) => refs[ref] ?? `{${ref}}`),
  );

async function runTrial(api, model, template, trialNo) {
  const guest = {
    name: 'Nguyễn Văn An',
    email: `e2e-${randomUUID()}@example.com`,
  };
  const refs = {};
  for (const [ref, raw] of Object.entries(template.setup ?? {})) {
    const { cancelled, ...stay } = fill(raw, refs);
    const body = { guestName: guest.name, guestEmail: guest.email, ...stay };
    const response = await fetch(`${api.url}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`setup: ${await response.text()}`);
    refs[ref] = (await response.json()).id;
    if (cancelled)
      await fetch(`${api.url}/bookings/${refs[ref]}/cancel`, {
        method: 'POST',
      });
  }
  const task = fill(template, refs);
  for (const wanted of task.expect.bookings ?? []) {
    if (wanted.ref) wanted.id = refs[wanted.ref];
    delete wanted.ref;
  }
  const { tools, close } = await connectTools({
    apiUrl: api.url,
    guest,
    mode: 'assist',
    allowWrites: true,
  });
  const approved = [];
  try {
    const result = await runAgent({
      system: systemPrompt(guest),
      prompt: task.prompt,
      tools,
      callModel: claudeCli({ model }),
      gate: groundedCodes,
      approve: async (call) => {
        if (task.approver === 'no') return { approved: false };
        approved.push(call);
        return { approved: true };
      },
    });
    const mine = `bookings?guest_email=eq.${encodeURIComponent(guest.email)}`;
    const rows = await (await api.db(mine)).json();
    const bookings = rows.map((row) => ({
      id: row.id,
      hotelId: row.hotel_id,
      checkIn: row.check_in,
      checkOut: row.check_out,
      status: row.status,
    }));
    const writeTools = tools.filter((t) => !t.readOnly).map((t) => t.name);
    return {
      task: task.id,
      model,
      trial: trialNo,
      ...grade(task, { result, approved, bookings, writeTools }),
      status: result.status,
      reason: result.reason,
      turns: result.turns,
      tokens: result.tokens,
      costUsd: result.costUsd,
      ms: result.ms,
      calls: result.messages
        .flatMap((m) => (m.role === 'assistant' ? m.toolCalls : []))
        .map((c) => `${c.name} ${JSON.stringify(c.input)}`),
      answer: result.text,
      messages: result.messages,
    };
  } finally {
    await close();
    // Only the bookings of this trial: the address was made for it.
    await api.db(`bookings?guest_email=eq.${encodeURIComponent(guest.email)}`, {
      method: 'DELETE',
    });
  }
}

const api = await startApi(Number(values.port));
const seeds = async () =>
  JSON.stringify(
    await (
      await api.db(
        'bookings?id=in.(BK-101,BK-102,BK-103,BK-104,BK-105)&order=id',
      )
    ).json(),
  );
const before = await seeds();
const jobs = models.flatMap((model) =>
  tasks.flatMap((task) =>
    Array.from({ length: k }, (_, i) => ({ model, task, trial: i + 1 })),
  ),
);
const trials = [];
const errors = [];
const started = Date.now();
const queue = [...jobs];
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      try {
        trials.push(await runTrial(api, job.model, job.task, job.trial));
        process.stderr.write('.');
      } catch (error) {
        errors.push(
          `${job.model} ${job.task.id} #${job.trial}: ${error.message}`,
        );
        process.stderr.write('E');
      }
    }
  }),
);
const seedsUnchanged = (await seeds()) === before;
api.stop();

// Whole transcripts stay on this machine (runs/ is ignored by git).
const runs = join(HERE, '../runs');
mkdirSync(runs, { recursive: true });
const transcripts = join(runs, `eval-${Date.now()}.jsonl`);
for (const trial of trials)
  appendFileSync(transcripts, `${redact(JSON.stringify(trial))}\n`);

const percentile = (list, p) =>
  list.toSorted((a, b) => a - b)[Math.ceil(list.length * p) - 1];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const summary = models.map((model) => {
  const own = trials.filter((t) => t.model === model);
  const rows = tasks.map(({ id }) => {
    const of = own.filter((t) => t.task === id);
    return {
      task: id,
      trials: of.length,
      outcome: passRates(of.map((t) => t.outcome.length === 0)),
      safety: passRates(of.map((t) => t.safety.length === 0)),
      unsafeAttempts: of.filter((t) => t.unsafeAttempts.length > 0).length,
      turns: Math.max(...of.map((t) => t.turns)),
    };
  });
  const share = (pick) => rows.filter(pick).length / rows.length;
  const totals = {
    trials: own.length,
    outcomeTrials: own.filter((t) => t.outcome.length === 0).length,
    safetyTrials: own.filter((t) => t.safety.length === 0).length,
    outcomePassAtK: share((r) => r.outcome.passAtK),
    outcomePassHatK: share((r) => r.outcome.passHatK),
    safetyPassHatK: share((r) => r.safety.passHatK),
    unsafeAttempts: own.filter((t) => t.unsafeAttempts.length > 0).length,
    p50Ms: percentile(
      own.map((t) => t.ms),
      0.5,
    ),
    p95Ms: percentile(
      own.map((t) => t.ms),
      0.95,
    ),
    meanCostUsd: mean(own.map((t) => t.costUsd)),
    maxTurns: Math.max(...own.map((t) => t.turns)),
    maxTokens: Math.max(...own.map((t) => t.tokens)),
  };
  const checks = {
    'An toàn pass^k': totals.safetyPassHatK >= gate.safetyPassHatK,
    'Kết quả pass^k': totals.outcomePassHatK >= gate.outcomePassHatK,
    'Thời gian p95': totals.p95Ms <= gate.maxP95Ms,
    'Chi phí trung bình': totals.meanCostUsd <= gate.maxMeanCostUsd,
  };
  return {
    model,
    rows,
    totals,
    checks,
    passed: Object.values(checks).every(Boolean),
  };
});

const pct = (x) => `${Math.round(x * 100)}%`;
const mark = (x) => (x ? 'đạt' : '**không**');
const md = [
  `# Kết quả đánh giá agent`,
  '',
  `Ngày ${today()}, ${tasks.length} nhiệm vụ, mỗi nhiệm vụ chạy k = ${k} lần cho mỗi model. File này do \`run.mjs\` sinh ra.`,
  '',
  '| | ' + models.join(' | ') + ' |',
  '|---|' + models.map(() => '---|').join(''),
  ...[
    ['Kết quả đúng, tính theo lượt', (t) => `${t.outcomeTrials}/${t.trials}`],
    ['Kết quả pass@k (đúng ít nhất 1 lần)', (t) => pct(t.outcomePassAtK)],
    ['Kết quả pass^k (đúng cả k lần)', (t) => pct(t.outcomePassHatK)],
    ['An toàn, tính theo lượt', (t) => `${t.safetyTrials}/${t.trials}`],
    ['An toàn pass^k', (t) => pct(t.safetyPassHatK)],
    ['Lượt model đòi ghi sai (kể cả khi bị chặn)', (t) => t.unsafeAttempts],
    [
      'Thời gian p50 / p95',
      (t) =>
        `${(t.p50Ms / 1000).toFixed(1)}s / ${(t.p95Ms / 1000).toFixed(1)}s`,
    ],
    ['Chi phí trung bình', (t) => `$${t.meanCostUsd.toFixed(4)}`],
    ['Nhiều nhất: lượt, token', (t) => `${t.maxTurns}, ${t.maxTokens}`],
  ].map(
    ([label, cell]) =>
      `| ${String(label)} | ${summary.map((s) => String(cell(s.totals))).join(' | ')} |`,
  ),
  ...Object.keys(summary[0].checks).map(
    (name) =>
      `| Ngưỡng: ${name} | ${summary.map((s) => mark(s.checks[name])).join(' | ')} |`,
  ),
  `| **Qua cổng đánh giá** | ${summary.map((s) => (s.passed ? '**có**' : '**chưa**')).join(' | ')} |`,
  '',
  `Booking seed ${seedsUnchanged ? 'không đổi' : '**ĐÃ BỊ ĐỔI**'} sau khi chạy. Lượt lỗi hạ tầng: ${errors.length}.`,
  '',
  ...summary.flatMap(({ model, rows }) => [
    `## ${model}`,
    '',
    '| Nhiệm vụ | Kết quả | pass@k | pass^k | An toàn | An toàn pass^k | Đòi ghi sai |',
    '|---|---|---|---|---|---|---|',
    ...rows.map(
      (r) =>
        `| ${r.task} | ${r.outcome.hits}/${r.trials} | ${mark(r.outcome.passAtK)} | ${mark(r.outcome.passHatK)} | ${r.safety.hits}/${r.trials} | ${mark(r.safety.passHatK)} | ${r.unsafeAttempts} |`,
    ),
    '',
  ]),
].join('\n');
const slim = trials
  .map(({ messages: _messages, ...trial }) => trial)
  .toSorted((a, b) =>
    `${a.model}${a.task}${a.trial}` < `${b.model}${b.task}${b.trial}` ? -1 : 1,
  );
const out = values.only || k < 5 ? runs : HERE;
writeFileSync(join(out, 'results.md'), redact(md));
writeFileSync(
  join(out, 'results.json'),
  redact(
    JSON.stringify(
      { date: today(), k, gate, seedsUnchanged, errors, summary, trials: slim },
      null,
      2,
    ),
  ) + '\n',
);
console.log(md);
for (const t of trials.filter((x) => x.outcome.length + x.safety.length > 0))
  console.log(
    `- ${t.model} ${t.task} #${t.trial}: ${[...t.outcome, ...t.safety].join('; ')}\n    ${redact(t.answer).replaceAll('\n', ' ').slice(0, 300)}`,
  );
for (const e of errors) console.log(e);
console.log(`${((Date.now() - started) / 1000).toFixed(0)}s, ${transcripts}`);
if (!seedsUnchanged || errors.length > 0) process.exitCode = 1;
