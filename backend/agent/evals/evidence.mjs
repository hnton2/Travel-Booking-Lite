// Real runs for agent/evidence: A01 stops at each limit, A02 is killed and goes on.
//   CLAUDE_BIN=... node agent/evals/evidence.mjs a01|a02|a02-replan
// Do not run a02-replan next to the eval: it changes a hotel price for a moment.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BACKEND, redact, startApi } from '../../mcp/evals/lib.mjs';
import { groundedCodes, systemPrompt } from '../src/assistant.ts';
import { claudeCli } from '../src/claude.ts';
import { runAgent } from '../src/loop.ts';
import { connectTools } from '../src/tools.ts';

const OUT = join(import.meta.dirname, '../evidence');
const part = process.argv[2];
const port = { a01: 3061, a02: 3062, 'a02-replan': 3063 }[part];
if (!port) throw new Error('Dùng: evidence.mjs a01|a02|a02-replan');

const api = await startApi(port);
const newEmail = () => `e2e-${randomUUID()}@example.com`;
const mine = (email) => `bookings?guest_email=eq.${encodeURIComponent(email)}`;
const bookingsOf = async (email) =>
  (await (await api.db(`${mine(email)}&order=id`)).json()).map((b) => ({
    id: b.id,
    hotel: b.hotel_id,
    checkIn: b.check_in,
    checkOut: b.check_out,
    status: b.status,
  }));
const cleanUp = (email) => api.db(mine(email), { method: 'DELETE' });
const save = (name, text) => writeFileSync(join(OUT, name), redact(text));

/** The same request each time; only the limits differ. */
async function limitRun(name, limits, env) {
  const guest = { name: 'Nguyễn Văn An', email: newEmail() };
  const created = await fetch(`${api.url}/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify({
      hotelId: 'HT-003',
      checkIn: '2027-03-01',
      checkOut: '2027-03-03',
      guestName: guest.name,
      guestEmail: guest.email,
    }),
  });
  const { id } = await created.json();
  const { tools, close } = await connectTools({
    apiUrl: api.url,
    guest,
    allowWrites: true,
  });
  const trace = [];
  try {
    const prompt = `Đổi ${id} sang khách sạn rẻ nhất ở cùng thành phố, giữ nguyên ngày.`;
    const { messages: _messages, ...result } = await runAgent({
      system: systemPrompt(guest),
      prompt,
      tools,
      callModel: claudeCli({ model: 'sonnet', env }),
      gate: groundedCodes,
      approve: async () => ({ approved: true }),
      limits,
      trace: (event) => trace.push(event),
    });
    return {
      name,
      prompt,
      limits,
      result,
      bookingsAfter: await bookingsOf(guest.email),
      trace,
    };
  } finally {
    await close();
    await cleanUp(guest.email);
  }
}

/** Runs the real CLI in its own process, so killing it is a real kill. */
function cli(runsDir, ...args) {
  return new Promise((done) => {
    const child = spawn(process.execPath, ['agent/src/cli.ts', ...args], {
      cwd: BACKEND,
      env: {
        ...process.env,
        TRAVELMATE_API_URL: api.url,
        AGENT_RUNS_DIR: runsDir,
        TRAVELMATE_AGENT_WRITES: '1',
      },
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let stdout = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.on('close', (code, signal) =>
      done({ command: args.join(' '), code, signal, stdout }),
    );
  });
}

const GOAL =
  'Chuyến 5 đêm từ 1/3/2027: 2 đêm Hà Nội, 1 đêm Đà Lạt, rồi 2 đêm Hội An. Thích chỗ điểm cao, có ăn sáng thì tốt.';

async function planned(email) {
  const runsDir = mkdtempSync(join(tmpdir(), 'agent-runs-'));
  const plan = await cli(
    runsDir,
    'plan',
    GOAL,
    '--max-total',
    '7000000',
    '--email',
    email,
  );
  const runId = plan.stdout.match(/Run (\S+):/)?.[1];
  if (!runId) throw new Error(`Không lập được kế hoạch: ${plan.stdout}`);
  const read = (file) => readFileSync(join(runsDir, runId, file), 'utf8');
  return { runsDir, runId, read, plan };
}

const step = (title, value) =>
  `\n## ${title}\n\n${typeof value === 'string' ? value.trim() : JSON.stringify(value, null, 2)}\n`;
const ran = ({ command, code, signal, stdout }) =>
  `$ npm run agent -- ${command}\n${stdout.trim()}\n(mã thoát ${code}, tín hiệu ${signal ?? 'không'})`;

try {
  if (part === 'a01') {
    const runs = await Promise.all([
      limitRun('Đối chứng: giới hạn mặc định', {}),
      limitRun('Giới hạn số lượt', { maxTurns: 3 }),
      limitRun('Giới hạn token', { maxTokens: 12_000 }),
      limitRun('Giới hạn thời gian', { maxMs: 6_000 }),
      limitRun(
        'Câu trả lời bị cắt thật',
        {},
        {
          CLAUDE_CODE_MAX_OUTPUT_TOKENS: '20',
        },
      ),
      limitRun(
        'Mất mạng thật',
        {},
        { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' },
      ),
    ]);
    save('a01-limits.json', `${JSON.stringify(runs, null, 2)}\n`);
    for (const { name, result, bookingsAfter } of runs)
      console.log(
        `${name}: ${result.status}/${result.reason} ${result.detail ?? ''} | ${result.turns} lượt, ${result.tokens} token, ${result.ms} ms | ${bookingsAfter.map((b) => `${b.hotel} ${b.status}`).join(', ')}`,
      );
  } else if (part === 'a02') {
    const email = newEmail();
    try {
      const { runsDir, runId, read, plan } = await planned(email);
      save('a02-plan.json', read('state.json'));
      const first = await cli(
        runsDir,
        'run',
        runId,
        '--approve',
        '--crash-at',
        's2:after_write',
      );
      save('a02-state-after-kill.json', read('state.json'));
      const afterKill = await bookingsOf(email);
      const linesBefore = read('trace.jsonl').trim().split('\n').length;
      const second = await cli(runsDir, 'run', runId);
      save('a02-state-final.json', read('state.json'));
      const afterResume = await bookingsOf(email);
      const third = await cli(runsDir, 'run', runId);
      const afterThird = await bookingsOf(email);
      const trace = read('trace.jsonl').trim().split('\n');
      const log = [
        '# A02: log chạy, bị giết, rồi chạy tiếp',
        '\nFile này do `evidence.mjs a02` sinh ra. Mỗi lệnh là một tiến trình riêng.',
        step('1. Lập kế hoạch', ran(plan)),
        step(
          '2. Chạy và bị SIGKILL ngay sau khi API đã tạo booking của s2',
          ran(first),
        ),
        step('Booking trong database lúc đó', afterKill),
        step('3. Tiến trình mới chạy tiếp', ran(second)),
        step('Booking trong database sau khi chạy tiếp', afterResume),
        step('4. Chạy thêm lần nữa khi đã xong', ran(third)),
        step(
          'Booking vẫn như cũ',
          JSON.stringify(afterThird) === JSON.stringify(afterResume)
            ? 'Không đổi.'
            : afterThird,
        ),
        step('Trace trước khi bị giết', trace.slice(0, linesBefore).join('\n')),
        step('Trace từ lúc chạy tiếp', trace.slice(linesBefore).join('\n')),
      ].join('\n');
      save('a02-resume.log.md', log);
      console.log(log.slice(0, 6000));
    } finally {
      await cleanUp(email);
    }
  } else {
    const email = newEmail();
    const hotel = 'hotels?id=eq.HT-009';
    const [{ price_per_night: original }] = await (await api.db(hotel)).json();
    try {
      const { runsDir, runId, read, plan } = await planned(email);
      const cap = JSON.parse(read('state.json')).steps.find((s) =>
        s.doneWhen.city.includes('Lạt'),
      ).doneWhen.maxPricePerNight;
      const raised = cap + 50_000;
      await api.db(hotel, {
        method: 'PATCH',
        body: JSON.stringify({ price_per_night: raised }),
      });
      const run = await cli(runsDir, 'run', runId, '--approve');
      const log = [
        '# A02: lập lại kế hoạch khi một bước hỏng',
        '\nFile này do `evidence.mjs a02-replan` sinh ra. Sau khi kế hoạch được duyệt, giá Pine Hill trong database local bị nâng lên trên giá trần của bước đó.',
        step('1. Kế hoạch ban đầu', ran(plan)),
        step(
          '2. Giá đổi',
          `Pine Hill: ${original} → ${raised} VND/đêm, giá trần của bước là ${cap}`,
        ),
        step('3. Chạy', ran(run)),
        step('Booking trong database', await bookingsOf(email)),
        step('Trace', read('trace.jsonl')),
      ].join('\n');
      save('a02-replan.log.md', log);
      console.log(log.slice(0, 4000));
    } finally {
      await api.db(hotel, {
        method: 'PATCH',
        body: JSON.stringify({ price_per_night: original }),
      });
      await cleanUp(email);
    }
  }
} finally {
  api.stop();
}
