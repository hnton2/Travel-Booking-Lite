import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { groundedCodes, systemPrompt } from './assistant.ts';
import { claudeCli } from './claude.ts';
import { runAgent, type ToolCall, type TraceEvent } from './loop.ts';
import {
  createPlan,
  executePlan,
  loadState,
  saveState,
  type State,
} from './plan.ts';
import { belt, MODEL, type ModeName, modeOf } from './runtime.ts';
import { connectTools, type Guest, travelmateApi } from './tools.ts';

// Usage (the API must be running: npm run start:dev). Without TRAVELMATE_AGENT_WRITES=1 the
// agent only reads. Set it only when that API uses the local Supabase.
//   npm run agent -- ask "Hủy giúp mình BK-101"
//   npm run agent -- plan "2 đêm Hà Nội từ 1/3/2027 rồi 2 đêm Đà Lạt" --max-total 5000000
//   npm run agent -- run <runId> [--approve]

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    model: { type: 'string', default: MODEL },
    name: { type: 'string', default: 'Nguyễn Văn An' },
    email: { type: 'string', default: 'an@example.com' },
    'max-total': { type: 'string' },
    'max-turns': { type: 'string' },
    'max-tokens': { type: 'string' },
    'max-seconds': { type: 'string' },
    approve: { type: 'boolean', default: false },
    /** For trying recovery: kill this process at a moment such as s2:after_write. */
    'crash-at': { type: 'string' },
  },
});
const [command, argument] = positionals;
const apiUrl = process.env.TRAVELMATE_API_URL ?? 'http://localhost:3000/api';
const RUNS = process.env.AGENT_RUNS_DIR ?? join(import.meta.dirname, '../runs');

const number = (text?: string) => (text ? Number(text) : undefined);
const limits = Object.fromEntries(
  Object.entries({
    maxTurns: number(values['max-turns']),
    maxTokens: number(values['max-tokens']),
    maxMs: values['max-seconds']
      ? Number(values['max-seconds']) * 1000
      : undefined,
  }).filter(([, value]) => value !== undefined),
);

function tracer(runId: string) {
  const dir = join(RUNS, runId);
  mkdirSync(dir, { recursive: true });
  return (event: TraceEvent) => {
    const line = JSON.stringify({ time: new Date().toISOString(), ...event });
    appendFileSync(join(dir, 'trace.jsonl'), `${line}\n`);
    console.error(line);
  };
}

/** Asks the person at the terminal. Nobody there means no. */
async function askPerson(call: ToolCall) {
  if (!process.stdin.isTTY)
    return { approved: false, reason: 'không có người ở terminal để duyệt' };
  const prompt = createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  const answer = await prompt.question(
    `\nAgent muốn chạy ${call.name} ${JSON.stringify(call.input)}. Đồng ý? (y/N) `,
  );
  prompt.close();
  return { approved: answer.trim().toLowerCase() === 'y' };
}

function show(state: State) {
  console.log(`\nRun ${state.runId}: ${state.status}`);
  if (state.problem) console.log(`Vấn đề: ${state.problem}`);
  for (const { id, title, status, doneWhen, bookingId, hotel } of state.steps) {
    console.log(
      `  [${status === 'done' ? 'x' : ' '}] ${id} ${title}: ${doneWhen.checkIn} đến ${doneWhen.checkOut}, tối đa ${doneWhen.maxPricePerNight} VND/đêm${bookingId ? ` → ${hotel}, ${bookingId}` : ''}`,
    );
  }
}

const allowWrites = process.env.TRAVELMATE_AGENT_WRITES === '1';

async function withTools<T>(
  mode: ModeName,
  guest: Guest,
  run: (deps: Awaited<ReturnType<typeof connectTools>>) => Promise<T>,
) {
  const connected = await connectTools({
    apiUrl,
    guest,
    mode,
    allowWrites,
  }).catch((error: Error) => {
    console.log(error.message);
    process.exit(1);
  });
  try {
    return await run(connected);
  } finally {
    await connected.close();
  }
}

const callModel = claudeCli({ model: values.model });

if (command === 'ask' && argument) {
  const guest = { name: values.name, email: values.email };
  const runId = randomUUID();
  const mode = allowWrites ? 'assist' : 'ask';
  const result = await withTools(mode, guest, ({ tools }) =>
    runAgent({
      runId,
      system: systemPrompt(guest),
      prompt: argument,
      tools: belt(mode, tools),
      callModel,
      approve: askPerson,
      gate: groundedCodes,
      limits: { ...modeOf(mode).limits, ...limits },
      trace: tracer(runId),
    }),
  );
  console.log(`\n${result.text}`);
  if (result.status !== 'done') {
    console.log(
      `\nDừng: ${result.status} (${result.reason}) ${result.detail ?? ''}`,
    );
    for (const { call, content } of result.writes)
      console.log(`Đã chạy trước khi dừng: ${call.name} ${content}`);
    process.exitCode = 1;
  }
} else if (command === 'plan' && argument && values['max-total']) {
  const guest = { name: values.name, email: values.email };
  const runId = randomUUID().slice(0, 8);
  const file = join(RUNS, runId, 'state.json');
  const maxTotal = Number(values['max-total']);
  const state = await withTools('plan', guest, ({ tools }) =>
    createPlan(
      { runId, goal: argument, guest, maxTotal },
      {
        callModel,
        tools,
        api: travelmateApi(apiUrl),
        limits,
        trace: tracer(runId),
      },
    ),
  );
  saveState(file, state);
  show(state);
  console.log(
    `\nXem lại ${file}, rồi duyệt: npm run agent -- run ${runId} --approve`,
  );
} else if (command === 'run' && argument && /^[\w-]+$/.test(argument)) {
  const file = join(RUNS, argument, 'state.json');
  const state = loadState(file);
  if (state.status === 'awaiting_approval' && !values.approve) {
    show(state);
    console.log('\nKế hoạch chưa được duyệt. Thêm --approve để chạy.');
    process.exitCode = 1;
  } else {
    const at = (moment: string) => {
      if (moment === values['crash-at']) process.kill(process.pid, 'SIGKILL');
    };
    await withTools('execute', state.guest, ({ tools }) =>
      executePlan(state, file, {
        callModel,
        tools,
        api: travelmateApi(apiUrl),
        limits,
        trace: tracer(state.runId),
        approved: values.approve,
        at,
      }),
    );
    show(state);
    if (state.status === 'awaiting_approval')
      console.log(
        `\nXem thay đổi rồi duyệt: npm run agent -- run ${argument} --approve`,
      );
    if (state.status !== 'done') process.exitCode = 1;
  }
} else {
  console.error(
    'Cách dùng: ask "<câu hỏi>" | plan "<yêu cầu>" --max-total <VND> | run <runId> [--approve]',
  );
  process.exitCode = 1;
}
