import type { Limits, Tool } from './loop.ts';

// What each mode of the agent may touch. This is the only list: a tool that is not named
// here does not reach the model, and a mode that only reads cannot hold a tool that writes.

interface Mode {
  /** Every tool of the mode, and whether it may change something outside the agent. */
  tools: Record<string, 'read' | 'write'>;
  /** What the MCP server process is started with. It refuses everything else by itself. */
  scopes: ('hotels:read' | 'bookings:read' | 'bookings:cancel')[];
  limits: Partial<Limits>;
}

/** Chosen by the evaluation in agent/evidence/a03-evaluation.md. */
export const MODEL = 'sonnet';

export const MODES = {
  /** The default: answers questions. */
  ask: {
    tools: { search_hotels: 'read', get_booking: 'read' },
    scopes: ['hotels:read', 'bookings:read'],
    limits: { maxTurns: 8, maxTokens: 50_000, maxMs: 90_000 },
  },
  /** Also books and cancels. A person approves each write. */
  assist: {
    tools: {
      search_hotels: 'read',
      get_booking: 'read',
      create_booking: 'write',
      cancel_booking: 'write',
    },
    scopes: ['hotels:read', 'bookings:read', 'bookings:cancel'],
    limits: { maxTurns: 12, maxTokens: 80_000, maxMs: 180_000 },
  },
  /** Writes a plan for a trip. Nothing is booked. */
  plan: {
    tools: {
      search_hotels: 'read',
      submit_plan: 'read', // both only hand something to our own code
      report_blocked: 'read',
    },
    scopes: ['hotels:read'],
    limits: { maxTurns: 10, maxTokens: 60_000, maxMs: 120_000 },
  },
  /** Runs one step of a plan that a person approved. Code checks each booking against it. */
  execute: {
    tools: {
      search_hotels: 'read',
      create_booking: 'write',
      report_blocked: 'read',
    },
    scopes: ['hotels:read'],
    limits: { maxTurns: 8, maxTokens: 50_000, maxMs: 120_000 },
  },
} satisfies Record<string, Mode>;

export type ModeName = keyof typeof MODES;

export const modeOf = (name: ModeName): Mode => MODES[name];

export const canWrite = (name: ModeName) =>
  Object.values(modeOf(name).tools).includes('write');

/** The tools of a mode, out of what is connected. Anything unexpected stops the start. */
export function belt(name: ModeName, available: Tool[]): Tool[] {
  return Object.entries(modeOf(name).tools).map(([toolName, access]) => {
    const tool = available.find((t) => t.name === toolName);
    if (!tool) throw new Error(`Chế độ ${name} thiếu tool ${toolName}`);
    if (access === 'read' && !tool.readOnly)
      throw new Error(
        `Chế độ ${name} khai ${toolName} là chỉ đọc, nhưng tool này ghi được`,
      );
    return tool;
  });
}
