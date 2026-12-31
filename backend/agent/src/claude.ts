import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type CallModel,
  type ModelReply,
  type ToolCall,
  TransientModelError,
} from './loop.ts';

// One model turn through `claude -p`, so no API key is needed. Claude Code gets no tools
// here: it returns which tools the model wants as JSON, and the loop decides what runs.

const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    toolCalls: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, input: { type: 'object' } },
        required: ['name', 'input'],
        additionalProperties: false,
      },
    },
  },
  required: ['text', 'toolCalls'],
  additionalProperties: false,
};

const PROTOCOL = `
# Cách trả lời
Mỗi lượt bạn nhận toàn bộ hội thoại dạng JSON và trả về đúng một object:
- Cần dữ liệu hay hành động: ghi các lời gọi vào "toolCalls", mỗi lời gọi là {"name", "input"}. Hệ thống bên ngoài sẽ chạy và gửi kết quả ở lượt sau. Các tool dưới đây luôn dùng được, nhưng chỉ qua "toolCalls": đừng gọi thẳng chúng như function, và đừng nói với khách là tool không khả dụng. Các lời gọi không phụ thuộc nhau thì gọi cùng một lượt.
- Đã xong, hoặc cần hỏi người dùng: để "toolCalls" rỗng và viết câu trả lời cho người dùng vào "text".

# Tool
`;

interface CliResult {
  subtype?: string;
  is_error?: boolean;
  api_error_status?: number | null;
  stop_reason?: string | null;
  result?: string;
  structured_output?: { text: string; toolCalls: Omit<ToolCall, 'id'>[] };
  total_cost_usd?: number;
  usage?: {
    input_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
    output_tokens?: number;
  };
}

let callCount = 0;

/** Turns the JSON of `claude -p` into a reply with a Messages API stop reason. */
export function toReply(result: CliResult): ModelReply {
  const usage = result.usage ?? {};
  const spent = {
    tokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.output_tokens ?? 0),
    costUsd: result.total_cost_usd ?? 0,
  };
  const early = (stopReason: string): ModelReply => ({
    stopReason,
    text: result.result ?? '',
    toolCalls: [],
    ...spent,
  });
  const stop = result.stop_reason ?? '';
  if (result.is_error) {
    if (stop === 'refusal' || stop === 'max_tokens') return early(stop);
    if (result.subtype === 'error_max_structured_output_retries')
      return early('schema_enforcement_failed');
    // For an API error Claude Code always writes stop_sequence, and for these two it gives
    // no status either. The message is all there is to tell them apart.
    const message = `claude -p: ${result.result ?? result.subtype ?? 'lỗi không rõ'}`;
    if (/exceeded the \d+ output token maximum/.test(message))
      return early('max_tokens');
    const status = result.api_error_status ?? 0;
    const offline = /ECONN|ENOTFOUND|ETIMEDOUT|EPIPE|timed out/i.test(message);
    if (status === 429 || status >= 500 || offline)
      throw new TransientModelError(message);
    throw new Error(message);
  }
  // Checked before the output is read: these replies can still hold half an answer.
  if (!['', 'end_turn', 'tool_use'].includes(stop)) return early(stop);
  if (!result.structured_output) return early('schema_enforcement_failed');
  const { text, toolCalls } = result.structured_output;
  return {
    // Claude Code hands structured output over through a tool of its own, so its own stop
    // reason is always tool_use. Whether our tools are wanted is what decides here.
    stopReason: toolCalls.length > 0 ? 'tool_use' : 'end_turn',
    text,
    toolCalls: toolCalls.map((call) => ({
      ...call,
      id: `call_${++callCount}`,
    })),
    ...spent,
  };
}

export function claudeCli(options: {
  model: string;
  bin?: string;
  env?: Record<string, string>;
}): CallModel {
  const bin = options.bin ?? process.env.CLAUDE_BIN ?? 'claude';
  // An empty folder, so no project CLAUDE.md or settings leak into the prompt.
  const cwd = mkdtempSync(join(tmpdir(), 'travelmate-agent-'));
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    // The loop owns the retries. Two layers would multiply them.
    CLAUDE_CODE_MAX_RETRIES: '0',
    ...options.env,
  };
  delete env.CLAUDECODE;

  return ({ system, tools, messages, signal }) =>
    new Promise((resolve, reject) => {
      const child = spawn(
        bin,
        [
          '-p',
          '--model',
          options.model,
          '--system-prompt',
          system + PROTOCOL + JSON.stringify(tools),
          '--json-schema',
          JSON.stringify(REPLY_SCHEMA),
          '--tools',
          '',
          '--strict-mcp-config',
          '--setting-sources',
          '',
          '--disable-slash-commands',
          '--no-session-persistence',
          '--output-format',
          'json',
        ],
        { cwd, env, signal, stdio: ['pipe', 'pipe', 'pipe'] },
      );
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk));
      child.on('error', reject);
      child.stdin.on('error', () => {}); // reported by 'close'
      child.on('close', (code) => {
        let result: CliResult;
        try {
          result = JSON.parse(stdout) as CliResult;
        } catch {
          return reject(
            new Error(`claude -p thoát với mã ${code}: ${stderr || stdout}`),
          );
        }
        try {
          resolve(toReply(result));
        } catch (error) {
          reject(error as Error);
        }
      });
      // One JSON value: text inside a tool result cannot pose as another turn.
      child.stdin.end(
        `Hội thoại tới giờ:\n${JSON.stringify(messages)}\n\nTrả về lượt tiếp theo của bạn.`,
      );
    });
}
