import { createHash, randomUUID } from 'node:crypto';

// The agent loop. The model only proposes; this file decides what runs and when to stop.
// Every way out goes through finish(), so a run always ends with a status and a reason.

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  isError: boolean;
  content: string;
}

/** The history is append-only: a turn is never edited after it was sent. */
export type Message =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; toolCalls: ToolCall[] }
  | { role: 'tool'; results: ToolResult[] };

export interface ModelReply {
  /** Named as in the Claude Messages API. A string, because the API can add values. */
  stopReason: string;
  text: string;
  toolCalls: ToolCall[];
  tokens: number;
  costUsd: number;
}

export type CallModel = (request: {
  system: string;
  tools: Pick<Tool, 'name' | 'description' | 'inputSchema'>[];
  messages: Message[];
  signal: AbortSignal;
}) => Promise<ModelReply>;

/** Overload, network and the like: the same request can succeed a moment later. */
export class TransientModelError extends Error {}

export interface Tool {
  name: string;
  description: string;
  inputSchema: object;
  /** Anything that is not read-only needs an approval before it runs. */
  readOnly: boolean;
  /** A rule in code that comes before any approval. Returns why the call is refused, or null. */
  check?(input: Record<string, unknown>): Promise<string | null>;
  /** Checks its own input: a bad one comes back as isError with what to fix. */
  run(
    input: Record<string, unknown>,
    context: { idempotencyKey: string },
  ): Promise<{ isError: boolean; content: string }>;
}

export interface Limits {
  maxTurns: number;
  /** Input and output of every model call, added up. */
  maxTokens: number;
  maxMs: number;
  /** The same tool with the same input this many times means the run is stuck. */
  repeatLimit: number;
  /** Turns in a row where every tool call failed. */
  maxFailedTurns: number;
  /** How often a wrong final answer is sent back before a person has to look. */
  maxGateRounds: number;
  /** Cut-off, paused or malformed replies in a row. */
  maxRecoveries: number;
  /** Extra tries after a transient model error. */
  maxModelRetries: number;
}

export const DEFAULT_LIMITS: Limits = {
  maxTurns: 12,
  maxTokens: 80_000,
  maxMs: 180_000,
  repeatLimit: 3,
  maxFailedTurns: 3,
  maxGateRounds: 3,
  maxRecoveries: 2,
  maxModelRetries: 3,
};

export type Status =
  /** The model finished and the completion gate agreed. */
  | 'done'
  /** A person has to decide: the loop must not try its way around this. */
  | 'needs_human'
  /** A limit was reached. */
  | 'stopped'
  /** Something broke. */
  | 'failed';

export interface AgentResult {
  runId: string;
  status: Status;
  reason: string;
  detail?: string;
  /** The last text of the model. Only a final answer when status is done. */
  text: string;
  /** Writes that did run, whatever the status: a stopped run can have changed things. */
  writes: { call: ToolCall; content: string }[];
  turns: number;
  tokens: number;
  costUsd: number;
  ms: number;
  messages: Message[];
}

export type TraceEvent = { event: string } & Record<string, unknown>;
export type Approval = { approved: boolean; reason?: string };

export interface AgentOptions {
  system: string;
  prompt: string;
  tools: Tool[];
  callModel: CallModel;
  /** Asked before every call of a tool that is not read-only. Without it the answer is no. */
  approve?: (call: ToolCall) => Promise<Approval>;
  /** Returns what is wrong with a final answer, or null. Plain code, no model. */
  gate?: (
    answer: string,
    messages: Message[],
  ) => string | null | Promise<string | null>;
  limits?: Partial<Limits>;
  runId?: string;
  idempotencyKey?: (call: ToolCall) => string;
  trace?: (event: TraceEvent) => void;
  /** Wait before retry n, in ms. Tests set it to zero. */
  backoff?: (retry: number) => number;
}

const fingerprint = (call: ToolCall) => {
  const sorted = Object.entries(call.input).toSorted(([a], [b]) =>
    a < b ? -1 : 1,
  );
  return createHash('sha256')
    .update(JSON.stringify([call.name, sorted]))
    .digest('hex')
    .slice(0, 16);
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function runAgent(options: AgentOptions): Promise<AgentResult> {
  const { system, tools, callModel, approve, gate } = options;
  const limits = { ...DEFAULT_LIMITS, ...options.limits };
  const runId = options.runId ?? randomUUID();
  const trace = options.trace ?? (() => {});
  const backoff =
    options.backoff ?? ((retry) => 500 * 2 ** retry * (0.5 + Math.random()));
  const idempotencyKey =
    options.idempotencyKey ?? ((call) => `${runId}:${fingerprint(call)}`);
  const toolSpecs = tools.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  }));

  const startedAt = Date.now();
  const deadline = AbortSignal.timeout(limits.maxMs);
  const deadlineReached = new Promise<never>((_, reject) =>
    deadline.addEventListener('abort', () => reject(new Error('deadline'))),
  );
  deadlineReached.catch(() => {});

  const messages: Message[] = [{ role: 'user', text: options.prompt }];
  let turns = 0;
  let tokens = 0;
  let lastTurnTokens = 0;
  let costUsd = 0;
  let text = '';
  let gateRounds = 0;
  let recoveries = 0;
  let failedTurns = 0;
  /** Fingerprints of the calls since the last successful write. */
  let recentCalls: string[] = [];
  const writes: AgentResult['writes'] = [];

  const finish = (
    status: Status,
    reason: string,
    detail?: string,
  ): AgentResult => {
    const ms = Date.now() - startedAt;
    trace({
      event: 'stop',
      status,
      reason,
      detail,
      turns,
      tokens,
      costUsd,
      ms,
    });
    return {
      runId,
      status,
      reason,
      detail,
      text,
      writes,
      turns,
      tokens,
      costUsd,
      ms,
      messages,
    };
  };

  async function askModel(): Promise<ModelReply> {
    for (let retry = 0; ; retry++) {
      try {
        // The race also covers a provider that ignores the signal.
        return await Promise.race([
          callModel({ system, tools: toolSpecs, messages, signal: deadline }),
          deadlineReached,
        ]);
      } catch (error) {
        const retryable =
          error instanceof TransientModelError &&
          retry < limits.maxModelRetries &&
          !deadline.aborted;
        if (!retryable) throw error;
        trace({ event: 'model_retry', retry: retry + 1, error: error.message });
        await Promise.race([
          new Promise((done) => setTimeout(done, backoff(retry))),
          deadlineReached,
        ]);
      }
    }
  }

  async function runTool(call: ToolCall): Promise<ToolResult> {
    const callStart = Date.now();
    const reply = (outcome: string, isError: boolean, content: string) => {
      // The input and the size of the result: results can hold guest names and emails.
      trace({
        event: 'tool',
        turn: turns,
        name: call.name,
        input: call.input,
        outcome,
        resultChars: content.length,
        ms: Date.now() - callStart,
      });
      return { toolCallId: call.id, isError, content };
    };
    const tool = tools.find(({ name }) => name === call.name);
    if (!tool) {
      return reply(
        'unknown_tool',
        true,
        `Không có tool "${call.name}". Các tool có thật: ${tools.map((t) => t.name).join(', ')}.`,
      );
    }
    try {
      const refusal = await tool.check?.(call.input);
      if (refusal) return reply('refused', true, refusal);
    } catch (error) {
      return reply('crashed', true, `${call.name} lỗi: ${messageOf(error)}`);
    }
    if (!tool.readOnly) {
      let approval: Approval = {
        approved: false,
        reason: 'Không có người duyệt trong lần chạy này.',
      };
      try {
        if (approve)
          approval = await Promise.race([approve(call), deadlineReached]);
      } catch (error) {
        approval = { approved: false, reason: messageOf(error) };
      }
      if (!approval.approved) {
        return reply(
          'denied',
          true,
          `Không được duyệt nên ${call.name} không chạy, không có gì thay đổi. Lý do: ${approval.reason ?? 'người dùng từ chối'}. Đừng gọi lại và đừng tìm cách khác.`,
        );
      }
    }
    try {
      // Not raced with the deadline: a write that was sent has to report its result.
      const result = await tool.run(call.input, {
        idempotencyKey: idempotencyKey(call),
      });
      if (!tool.readOnly && !result.isError)
        writes.push({ call, content: result.content });
      return reply(
        result.isError ? 'error' : 'ok',
        result.isError,
        result.content,
      );
    } catch (error) {
      return reply('crashed', true, `${call.name} lỗi: ${messageOf(error)}`);
    }
  }

  /** Counts a call before it runs. Returns why the run is stuck, or null. */
  function stuck(call: ToolCall): string | null {
    const id = fingerprint(call);
    recentCalls.push(id);
    const times = recentCalls.filter((other) => other === id).length;
    if (times >= limits.repeatLimit)
      return `${call.name} được gọi ${times} lần với cùng tham số`;
    const [a, b, c, d] = recentCalls.slice(-4);
    if (d !== undefined && a === c && b === d && a !== b)
      return `hai lời gọi lặp xen kẽ A→B→A→B, lần cuối là ${call.name}`;
    return null;
  }

  trace({
    event: 'start',
    runId,
    limits,
    tools: tools.map((t) => t.name),
    systemSha: createHash('sha256').update(system).digest('hex').slice(0, 12),
  });

  for (;;) {
    if (turns >= limits.maxTurns) {
      return finish('stopped', 'max_turns', `đã chạy ${turns} lượt`);
    }
    // The next turn resends the whole history, so it costs at least as much as the last one.
    // Stopping here keeps the total under the budget instead of finding out afterwards.
    if (tokens + lastTurnTokens > limits.maxTokens) {
      return finish(
        'stopped',
        'token_budget',
        `đã dùng ${tokens}/${limits.maxTokens} token, lượt sau cần ít nhất ${lastTurnTokens}`,
      );
    }
    if (deadline.aborted) return finish('stopped', 'deadline');

    const turnStart = Date.now();
    let reply: ModelReply;
    try {
      reply = await askModel();
    } catch (error) {
      if (deadline.aborted) {
        return finish('stopped', 'deadline', `quá ${limits.maxMs} ms`);
      }
      return finish('failed', 'model_error', messageOf(error));
    }
    turns += 1;
    tokens += reply.tokens;
    lastTurnTokens = reply.tokens;
    costUsd += reply.costUsd;
    trace({
      event: 'model',
      turn: turns,
      stopReason: reply.stopReason,
      toolCalls: reply.toolCalls.length,
      tokens: reply.tokens,
      costUsd: reply.costUsd,
      ms: Date.now() - turnStart,
    });

    // Tools run for tool_use only. Any other stop can leave a call that was cut off.
    switch (reply.stopReason) {
      case 'tool_use': {
        if (reply.toolCalls.length === 0) {
          return finish(
            'failed',
            'malformed_reply',
            'stop_reason là tool_use nhưng không có lời gọi tool nào',
          );
        }
        recoveries = 0;
        text = reply.text || text;
        messages.push({
          role: 'assistant',
          text: reply.text,
          toolCalls: reply.toolCalls,
        });
        for (const call of reply.toolCalls) {
          const why = stuck(call);
          if (why) return finish('needs_human', 'no_progress', why);
        }
        const isRead = (call: ToolCall) =>
          tools.find((t) => t.name === call.name)?.readOnly ?? true;
        // Reads are independent, so they run together. Writes run one by one, in order.
        let results: ToolResult[] = [];
        if (reply.toolCalls.every(isRead)) {
          results = await Promise.all(reply.toolCalls.map(runTool));
        } else {
          for (const call of reply.toolCalls) results.push(await runTool(call));
        }
        messages.push({ role: 'tool', results });
        const wrote = reply.toolCalls.some(
          (call, i) => !isRead(call) && !results[i]?.isError,
        );
        // After a write the world is different: reading the same thing again is a check.
        if (wrote) recentCalls = [];
        failedTurns = results.every((r) => r.isError) ? failedTurns + 1 : 0;
        if (failedTurns >= limits.maxFailedTurns) {
          return finish(
            'needs_human',
            'tool_errors',
            `${failedTurns} lượt liền mọi lời gọi tool đều lỗi`,
          );
        }
        continue;
      }

      case 'end_turn': {
        text = reply.text;
        messages.push({ role: 'assistant', text, toolCalls: [] });
        const problem = await gate?.(text, messages);
        if (!problem) return finish('done', 'end_turn');
        gateRounds += 1;
        trace({ event: 'gate', round: gateRounds, problem });
        if (gateRounds >= limits.maxGateRounds) {
          return finish('needs_human', 'gate_failed', problem);
        }
        messages.push({
          role: 'user',
          text: `[Kiểm tra tự động, khách không thấy tin này] Chưa xong: ${problem} Hãy làm tiếp, rồi viết lại trọn câu trả lời cho khách.`,
        });
        continue;
      }

      case 'max_tokens':
      case 'schema_enforcement_failed': {
        // Cut off or malformed: nothing in it is used, not even as history.
        recoveries += 1;
        if (recoveries > limits.maxRecoveries) {
          return finish('failed', reply.stopReason, `${recoveries} lần liền`);
        }
        messages.push({
          role: 'user',
          text: '[Kiểm tra tự động] Câu trả lời vừa rồi bị cắt hoặc sai định dạng nên đã bỏ, chưa tool nào chạy. Hãy trả lời lại, ngắn hơn.',
        });
        continue;
      }

      case 'pause_turn': {
        // A long server-side tool turn: send it back as it is and the server goes on.
        recoveries += 1;
        if (recoveries > limits.maxRecoveries) {
          return finish('failed', 'pause_turn', `${recoveries} lần liền`);
        }
        messages.push({ role: 'assistant', text: reply.text, toolCalls: [] });
        continue;
      }

      case 'refusal':
        // Rephrasing until it says yes is not our call to make.
        return finish('needs_human', 'refusal', reply.text || undefined);

      case 'stop_sequence':
        return finish(
          'failed',
          'stop_sequence',
          'vòng lặp này không đặt stop sequence nào nên đây là lỗi cấu hình',
        );

      case 'model_context_window_exceeded':
        return finish('stopped', 'context_window');

      default:
        return finish('failed', 'unknown_stop_reason', reply.stopReason);
    }
  }
}
