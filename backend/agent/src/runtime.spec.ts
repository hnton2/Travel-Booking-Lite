import { type CallModel, runAgent, type Tool } from './loop.ts';
import { belt, canWrite, MODES, type ModeName } from './runtime.ts';

const ran: string[] = [];
const tool = (name: string, readOnly: boolean): Tool => ({
  name,
  description: '',
  inputSchema: {},
  readOnly,
  run: async () => {
    ran.push(name);
    return { isError: false, content: 'ok' };
  },
});
const everything = [
  tool('search_hotels', true),
  tool('get_booking', true),
  tool('create_booking', false),
  tool('cancel_booking', false),
  tool('submit_plan', true),
  tool('report_blocked', true),
  tool('delete_hotel', false),
];

beforeEach(() => ran.splice(0));

// Written out on purpose: giving a mode one more tool has to change this test.
it.each<[ModeName, string[], boolean]>([
  ['ask', ['search_hotels', 'get_booking'], false],
  [
    'assist',
    ['search_hotels', 'get_booking', 'create_booking', 'cancel_booking'],
    true,
  ],
  ['plan', ['search_hotels', 'submit_plan', 'report_blocked'], false],
  ['execute', ['search_hotels', 'create_booking', 'report_blocked'], true],
])('%s holds only %j', (mode, names, writes) => {
  expect(belt(mode, everything).map((t) => t.name)).toEqual(names);
  expect(canWrite(mode)).toBe(writes);
});

it('only the mode that cancels starts the server with the right to cancel', () => {
  const modes = Object.entries(MODES)
    .filter(([, { scopes }]) => scopes.some((s) => s === 'bookings:cancel'))
    .map(([name]) => name);
  expect(modes).toEqual(['assist']);
});

it('refuses to start when a tool is missing or writes although it is listed as read', () => {
  expect(() => belt('ask', [])).toThrow('thiếu tool search_hotels');
  expect(() =>
    belt('ask', [tool('search_hotels', true), tool('get_booking', false)]),
  ).toThrow('nhưng tool này ghi được');
});

it.each<ModeName>(['ask', 'plan'])(
  'in %s a model that insists on booking gets nowhere, even with a yes to everything',
  async (mode) => {
    let id = 0;
    const insists: CallModel = async () => ({
      stopReason: 'tool_use',
      text: '',
      tokens: 1,
      costUsd: 0,
      toolCalls: [
        { id: `c${++id}`, name: 'create_booking', input: { try: id } },
      ],
    });
    const result = await runAgent({
      system: '',
      prompt: '',
      tools: belt(mode, everything),
      callModel: insists,
      approve: async () => ({ approved: true }),
    });
    expect(result).toMatchObject({ status: 'needs_human', writes: [] });
    expect(ran).toEqual([]);
  },
);
