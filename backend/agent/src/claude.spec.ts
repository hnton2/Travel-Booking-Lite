import { toReply } from './claude.ts';
import { TransientModelError } from './loop.ts';
import { groundedCodes } from './assistant.ts';

const usage = {
  input_tokens: 1,
  cache_creation_input_tokens: 2,
  cache_read_input_tokens: 3,
  output_tokens: 4,
};
const ok = {
  subtype: 'success',
  is_error: false,
  stop_reason: 'tool_use',
  usage,
};

it('maps structured output to tool_use or end_turn and counts every token', () => {
  const call = { name: 'get_booking', input: { id: 'BK-101' } };
  expect(
    toReply({ ...ok, structured_output: { text: '', toolCalls: [call] } }),
  ).toMatchObject({ stopReason: 'tool_use', toolCalls: [call], tokens: 10 });
  expect(
    toReply({ ...ok, structured_output: { text: 'Chào', toolCalls: [] } }),
  ).toMatchObject({ stopReason: 'end_turn', text: 'Chào' });
});

it.each(['refusal', 'max_tokens', 'something_new'])(
  'passes %s on, even next to a usable output',
  (stop_reason) => {
    const output = {
      text: '',
      toolCalls: [{ name: 'cancel_booking', input: {} }],
    };
    expect(
      toReply({ ...ok, stop_reason, structured_output: output }),
    ).toMatchObject({ stopReason: stop_reason, toolCalls: [] });
  },
);

it('reports a missing output as a schema failure', () => {
  expect(toReply(ok).stopReason).toBe('schema_enforcement_failed');
});

// What Claude Code 2.1.358 really returns: stop_sequence and no status for both.
const apiError = (result: string) => ({
  subtype: 'success',
  is_error: true,
  stop_reason: 'stop_sequence',
  api_error_status: null,
  result: `API Error: ${result}`,
});

it('recognises an answer that was cut off', () => {
  const cut = apiError(
    "Claude's response exceeded the 400 output token maximum. To configure this behavior, set the CLAUDE_CODE_MAX_OUTPUT_TOKENS environment variable.",
  );
  expect(toReply(cut).stopReason).toBe('max_tokens');
});

it.each([
  [{ api_error_status: 529 }, true],
  [{ api_error_status: 429 }, true],
  [{ api_error_status: 401 }, false],
  [
    apiError(
      'Connection refused — a firewall or proxy may be blocking it (ECONNREFUSED)',
    ),
    true,
  ],
  [apiError('something else'), false],
])('%#: worth another try is %s', (result, transient) => {
  let error: unknown;
  try {
    toReply({ is_error: true, stop_reason: 'stop_sequence', ...result });
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeInstanceOf(Error);
  expect(error instanceof TransientModelError).toBe(transient);
});

it('groundedCodes finds codes nobody mentioned', async () => {
  const messages = [
    { role: 'user' as const, text: 'Xem BK-101' },
    {
      role: 'tool' as const,
      results: [{ toolCallId: 'c', isError: false, content: 'HT-001' }],
    },
    { role: 'assistant' as const, text: '', toolCalls: [] },
  ];
  expect(await groundedCodes('BK-101 ở HT-001', messages)).toBeNull();
  expect(await groundedCodes('Đã đặt BK-999', messages)).toContain('BK-999');
});
