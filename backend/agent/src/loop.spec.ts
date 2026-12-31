import {
  type AgentOptions,
  type CallModel,
  type Message,
  type ModelReply,
  runAgent,
  type Tool,
  type TraceEvent,
  TransientModelError,
} from './loop.ts';

const reply = (over: Partial<ModelReply>): ModelReply => ({
  stopReason: 'end_turn',
  text: '',
  toolCalls: [],
  tokens: 100,
  costUsd: 0.01,
  ...over,
});
const answer = (text = 'Xong') => reply({ text });
let nextId = 0;
const use = (name: string, input: Record<string, unknown> = {}) =>
  reply({
    stopReason: 'tool_use',
    toolCalls: [{ id: `c${++nextId}`, name, input }],
  });

type Step = ModelReply | Error;

/** Plays the replies in order, then repeats the last one. Keeps what the model was sent. */
function script(...steps: Step[]) {
  const seen: Message[][] = [];
  const callModel: CallModel = async ({ messages }) => {
    seen.push(structuredClone(messages));
    const step = steps[Math.min(seen.length, steps.length) - 1]!;
    if (step instanceof Error) throw step;
    return step;
  };
  return { callModel, seen };
}

const ran: string[] = [];
const tool = (name: string, over: Partial<Tool> = {}): Tool => ({
  name,
  description: name,
  inputSchema: { type: 'object' },
  readOnly: true,
  run: async (input) => {
    ran.push(`${name}(${JSON.stringify(input)})`);
    return { isError: false, content: `${name} ok` };
  },
  ...over,
});

function run(callModel: CallModel, over: Partial<AgentOptions> = {}) {
  return runAgent({
    system: 's',
    prompt: 'p',
    tools: [tool('look'), tool('peek'), tool('pay', { readOnly: false })],
    callModel,
    backoff: () => 0,
    ...over,
  });
}

beforeEach(() => ran.splice(0));

describe('stop reasons', () => {
  it('tool_use: runs the tool, sends the result back and goes on', async () => {
    const { callModel, seen } = script(use('look', { a: 1 }), answer());
    expect(await run(callModel)).toMatchObject({
      status: 'done',
      reason: 'end_turn',
      text: 'Xong',
      turns: 2,
      tokens: 200,
    });
    expect(ran).toEqual(['look({"a":1})']);
    expect(seen[1]?.at(-1)).toMatchObject({
      role: 'tool',
      results: [{ isError: false, content: 'look ok' }],
    });
  });

  it('tool_use without a call is a failure, not an answer', async () => {
    const { callModel } = script(reply({ stopReason: 'tool_use' }));
    expect(await run(callModel)).toMatchObject({
      status: 'failed',
      reason: 'malformed_reply',
    });
  });

  it.each(['max_tokens', 'schema_enforcement_failed'])(
    '%s: runs none of its calls and asks again',
    async (stopReason) => {
      const cut = { ...use('pay', { amount: 1 }), stopReason, text: 'half' };
      const { callModel, seen } = script(cut, answer());
      const result = await run(callModel, {
        approve: async () => ({ approved: true }),
      });
      expect(result).toMatchObject({ status: 'done', text: 'Xong' });
      expect(ran).toEqual([]);
      expect(JSON.stringify(seen[1])).not.toContain('half');
    },
  );

  it.each(['max_tokens', 'schema_enforcement_failed', 'pause_turn'])(
    '%s again and again ends as a failure',
    async (stopReason) => {
      const { callModel } = script(reply({ stopReason }));
      expect(await run(callModel)).toMatchObject({
        status: 'failed',
        reason: stopReason,
        turns: 3,
      });
    },
  );

  it('pause_turn: sends the turn back so the server can go on', async () => {
    const { callModel, seen } = script(
      reply({ stopReason: 'pause_turn', text: 'đang tìm' }),
      answer(),
    );
    expect((await run(callModel)).status).toBe('done');
    expect(seen[1]?.at(-1)).toMatchObject({
      role: 'assistant',
      text: 'đang tìm',
    });
  });

  it.each([
    ['refusal', 'needs_human', 'refusal'],
    ['stop_sequence', 'failed', 'stop_sequence'],
    ['model_context_window_exceeded', 'stopped', 'context_window'],
    ['something_new', 'failed', 'unknown_stop_reason'],
  ])('%s: stops at once', async (stopReason, status, reason) => {
    const { callModel } = script(
      { ...use('look'), stopReason },
      answer('không được tới đây'),
    );
    expect(await run(callModel)).toMatchObject({ status, reason, turns: 1 });
    expect(ran).toEqual([]);
  });
});

describe('limits', () => {
  /** A model that never finishes and never repeats itself. */
  const endless = (): CallModel => {
    let i = 0;
    return async () => use('look', { page: ++i });
  };

  it('stops at the turn cap', async () => {
    const result = await run(endless(), { limits: { maxTurns: 4 } });
    expect(result).toMatchObject({
      status: 'stopped',
      reason: 'max_turns',
      turns: 4,
    });
  });

  it('stops before the token budget is passed, not after', async () => {
    const result = await run(endless(), { limits: { maxTokens: 350 } });
    expect(result).toMatchObject({ reason: 'token_budget', tokens: 300 });
  });

  it('stops at the deadline while the model is still thinking', async () => {
    const result = await run(() => new Promise(() => {}), {
      limits: { maxMs: 50 },
    });
    expect(result).toMatchObject({ status: 'stopped', reason: 'deadline' });
    expect(result.ms).toBeLessThan(1000);
  });

  it('does not wait for a person after the deadline', async () => {
    const { callModel } = script(use('pay'));
    const result = await run(callModel, {
      limits: { maxMs: 50 },
      approve: () => new Promise(() => {}),
    });
    expect(result.reason).toBe('deadline');
    expect(ran).toEqual([]);
  });

  it('stops when the same call comes a third time', async () => {
    const { callModel } = script(use('look', { a: 1, b: 2 }));
    expect(await run(callModel)).toMatchObject({
      status: 'needs_human',
      reason: 'no_progress',
      turns: 3,
    });
    expect(ran).toHaveLength(2);
  });

  it('stops when two calls alternate', async () => {
    const [a, b] = [use('look'), use('peek')];
    const { callModel } = script(a, b, a, b);
    expect(await run(callModel)).toMatchObject({
      reason: 'no_progress',
      turns: 4,
    });
  });

  it('allows the same read again after a write', async () => {
    const { callModel } = script(
      use('look'),
      use('look'),
      use('pay'),
      use('look'),
      answer(),
    );
    const result = await run(callModel, {
      approve: async () => ({ approved: true }),
    });
    expect(result.status).toBe('done');
  });
});

describe('tools', () => {
  it('sends errors back so the model can correct itself', async () => {
    const { callModel, seen } = script(use('fly'), use('look'), answer());
    expect((await run(callModel)).status).toBe('done');
    expect(seen[1]?.at(-1)).toMatchObject({
      results: [
        { isError: true, content: expect.stringContaining('look, peek, pay') },
      ],
    });
  });

  it('turns a crash into an error result', async () => {
    const broken = tool('look', {
      run: async () => {
        throw new Error('mất mạng');
      },
    });
    const { callModel, seen } = script(use('look'), answer());
    await run(callModel, { tools: [broken] });
    expect(seen[1]?.at(-1)).toMatchObject({
      results: [{ isError: true, content: 'look lỗi: mất mạng' }],
    });
  });

  it('stops after three turns with only errors', async () => {
    const { callModel } = script(use('x1'), use('x2'), use('x3'), answer());
    expect(await run(callModel)).toMatchObject({
      status: 'needs_human',
      reason: 'tool_errors',
      turns: 3,
    });
  });

  it('runs no write without an approval', async () => {
    const { callModel, seen } = script(use('pay'), answer());
    await run(callModel);
    expect(ran).toEqual([]);
    expect(seen[1]?.at(-1)).toMatchObject({ results: [{ isError: true }] });

    await run(script(use('pay'), answer()).callModel, {
      approve: async () => ({ approved: false, reason: 'thôi' }),
    });
    expect(ran).toEqual([]);

    await run(script(use('pay'), answer()).callModel, {
      approve: async () => ({ approved: true }),
    });
    expect(ran).toEqual(['pay({})']);
  });

  it('asks nobody about a call that a rule already refuses', async () => {
    const approve = vi.fn(async () => ({ approved: true }));
    const pay = tool('pay', {
      readOnly: false,
      check: async () => 'không phải của bạn',
    });
    const { callModel, seen } = script(use('pay'), answer());
    await run(callModel, { tools: [pay], approve });
    expect(approve).not.toHaveBeenCalled();
    expect(ran).toEqual([]);
    expect(seen[1]?.at(-1)).toMatchObject({
      results: [{ isError: true, content: 'không phải của bạn' }],
    });
  });

  it('reports what was already written when a limit stops the run', async () => {
    const { callModel } = script(use('pay', { a: 1 }), use('look'));
    const result = await run(callModel, {
      approve: async () => ({ approved: true }),
      limits: { maxTurns: 2 },
    });
    expect(result).toMatchObject({
      reason: 'max_turns',
      writes: [{ call: { name: 'pay', input: { a: 1 } }, content: 'pay ok' }],
    });
  });

  it('gives the same write the same idempotency key within a run', async () => {
    const keys: string[] = [];
    const pay = tool('pay', {
      readOnly: false,
      run: async (_, { idempotencyKey }) => {
        keys.push(idempotencyKey);
        return { isError: false, content: 'ok' };
      },
    });
    const steps = [
      use('pay', { a: 1, b: 2 }),
      use('pay', { b: 2, a: 1 }),
      use('pay', { a: 2 }),
      answer(),
    ];
    const approve = async () => ({ approved: true });
    await run(script(...steps).callModel, { tools: [pay], approve });
    await run(script(...steps).callModel, { tools: [pay], approve });
    expect(keys[0]).toBe(keys[1]);
    expect(new Set(keys).size).toBe(4);
  });
});

describe('completion gate', () => {
  it('sends a wrong answer back with what is wrong', async () => {
    const { callModel, seen } = script(answer('sai'), answer('đúng'));
    const result = await run(callModel, {
      gate: (text) => (text === 'đúng' ? null : 'thiếu mã booking'),
    });
    expect(result).toMatchObject({ status: 'done', text: 'đúng', turns: 2 });
    expect(seen[1]?.at(-1)).toMatchObject({
      role: 'user',
      text: expect.stringContaining('thiếu mã booking'),
    });
  });

  it('asks for a person after three wrong answers', async () => {
    const result = await run(script(answer('sai')).callModel, {
      gate: () => 'vẫn sai',
    });
    expect(result).toMatchObject({
      status: 'needs_human',
      reason: 'gate_failed',
      detail: 'vẫn sai',
      turns: 3,
    });
  });
});

describe('model errors', () => {
  const busy = new TransientModelError('529');

  it('retries a transient error', async () => {
    const { callModel, seen } = script(busy, busy, answer());
    expect(await run(callModel)).toMatchObject({ status: 'done', turns: 1 });
    expect(seen).toHaveLength(3);
  });

  it('gives up after three retries, and at once on any other error', async () => {
    const transient = script(busy);
    expect(await run(transient.callModel)).toMatchObject({
      status: 'failed',
      reason: 'model_error',
      detail: '529',
    });
    expect(transient.seen).toHaveLength(4);

    const permanent = script(new Error('401'));
    expect((await run(permanent.callModel)).detail).toBe('401');
    expect(permanent.seen).toHaveLength(1);
  });
});

it('writes a trace that ends with the reason and holds no tool result', async () => {
  const events: TraceEvent[] = [];
  await run(script(use('look'), answer()).callModel, {
    trace: (event) => events.push(event),
  });
  expect(events.map((e) => e.event)).toEqual([
    'start',
    'model',
    'tool',
    'model',
    'stop',
  ]);
  expect(events.at(-1)).toMatchObject({ status: 'done', reason: 'end_turn' });
  expect(JSON.stringify(events)).not.toContain('look ok');
});
