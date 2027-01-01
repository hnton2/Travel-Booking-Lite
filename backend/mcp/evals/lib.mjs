// Shared by the eval and the evidence script: a local API, and one `claude -p` session.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const BACKEND = resolve(import.meta.dirname, '../..');
export const SERVER = join(BACKEND, 'mcp/mcp-server.ts');
const CLAUDE = process.env.CLAUDE_BIN ?? 'claude';
const SYSTEM =
  'Bạn là trợ lý của TravelMate, một app đặt khách sạn. Trả lời ngắn gọn bằng ngôn ngữ của khách.';

const supabaseEnv = () =>
  Object.fromEntries(
    execFileSync('npx', ['supabase', 'status', '-o', 'env'], {
      cwd: BACKEND,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .flatMap((line) => {
        const match = line.match(/^(\w+)="?([^"]*)"?$/);
        return match ? [[match[1], match[2]]] : [];
      }),
  );

/**
 * Claude Code tells the model the signed-in person's email, and the model may repeat it.
 * These files are committed, so only the example addresses of the seed data stay.
 */
export const redact = (text) =>
  text.replace(/[\w.%+-]+@(?!example\.com\b)[\w-]+(\.[\w-]+)+/g, '[email]');

/** The built API on its own port, always on local Supabase whatever backend/.env says. */
export async function startApi(port = 3055) {
  const { API_URL, SECRET_KEY } = supabaseEnv();
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(API_URL ?? ''))
    throw new Error('Local Supabase is not running: npm run db:start');
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: BACKEND,
    env: {
      PATH: process.env.PATH,
      PORT: String(port),
      SUPABASE_URL: API_URL,
      SUPABASE_SECRET_KEY: SECRET_KEY,
    },
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}/api`;
  /** The local database itself, for what the API cannot do: list, clean up, change a price. */
  const db = (path, init) =>
    fetch(`${API_URL}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: SECRET_KEY,
        Authorization: `Bearer ${SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
    });
  for (let i = 0; i < 50; i++) {
    if (child.exitCode !== null) break;
    const up = await fetch(`${url}/health`).catch(() => null);
    if (up?.ok)
      return {
        url,
        stop: () => child.kill(),
        deleteBooking: (id) => db(`bookings?id=eq.${id}`, { method: 'DELETE' }),
        db,
        secret: SECRET_KEY,
      };
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('The API did not start: run npm run build first');
}

/**
 * Asks one question in an empty folder, with the TravelMate server as the only tools.
 * Returns the tool calls with their results, the answer and the cost.
 */
export function ask(question, options) {
  const {
    model = 'sonnet',
    server = SERVER,
    env = {},
    settings,
    mcp = true,
    system = SYSTEM,
    /** '' for no built-in tools, 'default' for all of Claude Code's own. */
    tools = '',
  } = options;
  const cwd = mkdtempSync(join(tmpdir(), 'travelmate-mcp-'));
  const config = join(cwd, 'mcp.json');
  writeFileSync(
    config,
    JSON.stringify({
      mcpServers: mcp
        ? { travelmate: { command: process.execPath, args: [server], env } }
        : {},
    }),
  );
  const args = [
    '-p',
    question,
    '--model',
    model,
    '--system-prompt',
    system,
    '--tools',
    tools,
    '--strict-mcp-config',
    '--mcp-config',
    config,
    '--setting-sources',
    '',
    '--settings',
    JSON.stringify(settings ?? { permissions: { allow: ['mcp__travelmate'] } }),
    '--disable-slash-commands',
    '--no-session-persistence',
    '--max-turns',
    '6',
    '--output-format',
    'stream-json',
    '--verbose',
  ];
  const childEnv = { ...process.env };
  delete childEnv.CLAUDECODE;
  // The tools must be there before the first turn.
  childEnv.MCP_CONNECTION_NONBLOCKING = 'false';
  return new Promise((done, fail) => {
    const child = spawn(CLAUDE, args, {
      cwd,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let raw = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (raw += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const timer = setTimeout(() => child.kill(), 120_000);
    child.on('close', () => {
      clearTimeout(timer);
      const events = raw
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
      const init = events.find((e) => e.subtype === 'init');
      const result = events.find((e) => e.type === 'result');
      if (!result) return fail(new Error(`claude failed: ${stderr || raw}`));
      const calls = [];
      for (const event of events) {
        for (const item of event.message?.content ?? []) {
          if (item.type === 'tool_use')
            calls.push({
              turn: event.message.id,
              id: item.id,
              name: item.name.replace('mcp__travelmate__', ''),
              input: item.input,
            });
          if (item.type === 'tool_result') {
            const call = calls.find((c) => c.id === item.tool_use_id);
            if (call)
              call.result = {
                tool_use_id: item.tool_use_id,
                is_error: item.is_error ?? false,
                content:
                  typeof item.content === 'string'
                    ? item.content
                    : item.content.map((c) => c.text ?? '').join(''),
              };
          }
        }
      }
      done({
        question,
        calls,
        raw,
        answer: result.result ?? `(${result.subtype})`,
        tools: (init?.tools ?? []).map((t) =>
          t.replace('mcp__travelmate__', ''),
        ),
        servers: init?.mcp_servers ?? [],
        model: init?.model,
        denials: result.permission_denials ?? [],
        cost: result.total_cost_usd ?? 0,
        turns: result.num_turns,
        usage: result.usage ?? {},
      });
    });
  });
}
