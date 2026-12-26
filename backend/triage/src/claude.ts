import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface ModelCall {
  system: string;
  user: string;
}

export interface ModelReply {
  text: string;
  latencyMs: number;
  costUsd: number;
}

export type CallModel = (call: ModelCall) => Promise<ModelReply>;

/**
 * Calls the model through `claude -p`, so no API key is needed. The model gets
 * no tools and no MCP servers: even if a message fools it, it cannot act.
 */
export function claudeCli(options: {
  model: string;
  bin?: string;
  timeoutMs?: number;
}): CallModel {
  const bin = options.bin ?? process.env.CLAUDE_BIN ?? 'claude';
  // An empty folder, so no project CLAUDE.md or settings leak into the prompt.
  const cwd = mkdtempSync(join(tmpdir(), 'triage-'));

  return ({ system, user }) =>
    new Promise((resolve, reject) => {
      const started = Date.now();
      const child = spawn(
        bin,
        [
          '-p',
          '--model',
          options.model,
          '--system-prompt',
          system,
          '--tools',
          '',
          '--strict-mcp-config',
          '--disable-slash-commands',
          '--no-session-persistence',
          '--output-format',
          'json',
        ],
        { cwd, stdio: ['pipe', 'pipe', 'pipe'] },
      );
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error(`claude -p quá ${options.timeoutMs ?? 120_000} ms`));
      }, options.timeoutMs ?? 120_000);

      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk));
      child.on('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        try {
          const result = JSON.parse(stdout) as {
            result?: string;
            is_error?: boolean;
            total_cost_usd?: number;
          };
          if (code !== 0 || result.is_error || result.result === undefined) {
            throw new Error(result.result ?? `exit ${code}`);
          }
          resolve({
            text: result.result,
            latencyMs: Date.now() - started,
            costUsd: result.total_cost_usd ?? 0,
          });
        } catch (error) {
          reject(
            new Error(
              `claude -p lỗi: ${(error as Error).message} ${stderr.trim()}`.trim(),
            ),
          );
        }
      });
      child.stdin.end(user);
    });
}
