import { appendFile, readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod';

// Lets an LLM work with TravelMate. Every tool only forwards to the HTTP API, so the
// business rules and error messages live in one place. What this server decides itself is
// permission: a tool runs only when its scope was granted at start-up, by the person who
// configured the server. Nothing the model sends can change that.
//
// stdout carries the protocol: log with console.error, never console.log.

const API_URL = readApiUrl(
  process.env.TRAVELMATE_API_URL ?? 'http://localhost:3000/api',
);
const TIMEOUT_MS = 10_000;
const AUDIT_FILE = process.env.TRAVELMATE_AUDIT_FILE;

const SCOPES = ['hotels:read', 'bookings:read', 'bookings:cancel'] as const;
type Scope = (typeof SCOPES)[number];
/** Read-only unless the configuration says otherwise. */
const GRANTED = readScopes(
  process.env.TRAVELMATE_SCOPES ?? 'hotels:read,bookings:read',
);

function readApiUrl(value: string): string {
  const url = new URL(value);
  // The address is shown to the model in error messages, so it must not carry a secret.
  if (url.username || url.password || url.search) {
    throw new Error(
      'TRAVELMATE_API_URL must not contain a user name, password or query string',
    );
  }
  return url.href.replace(/\/+$/, '');
}

function readScopes(value: string): ReadonlySet<Scope> {
  const names = value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  for (const name of names) {
    if (!SCOPES.includes(name as Scope)) {
      throw new Error(
        `Unknown scope "${name}" in TRAVELMATE_SCOPES. Use: ${SCOPES.join(', ')}`,
      );
    }
  }
  return new Set(names as Scope[]);
}

const CONTRACT = new URL('../docs/api-contract.md', import.meta.url);

const bookingId = z
  .string()
  .regex(
    /^BK-\d+$/,
    'Mã booking phải có dạng BK- rồi tới số, ví dụ BK-102. Nếu người dùng chưa cho mã thì hỏi lại, không đoán.',
  )
  .describe('Mã booking, dạng BK- rồi tới số, ví dụ BK-102');

const readOnly = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

function toolError(text: string) {
  return { content: [{ type: 'text' as const, text }], isError: true };
}

type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

/**
 * Runs a tool only when its scope is granted, and writes one audit line either way.
 * The line holds the arguments, never the result: results contain guest names and emails.
 */
async function guarded(
  tool: string,
  scope: Scope,
  args: object,
  run: () => Promise<ToolResult>,
): Promise<ToolResult> {
  const allowed = GRANTED.has(scope);
  const result = allowed
    ? await run()
    : toolError(
        JSON.stringify({
          code: 'PERMISSION_DENIED',
          message: `Kết nối này không có quyền ${scope} nên ${tool} không chạy và không có gì thay đổi. Đừng gọi lại và đừng tìm cách khác. Hãy nói người dùng tự làm trên web TravelMate.`,
        }),
      );
  const outcome = !allowed ? 'denied' : result.isError ? 'error' : 'ok';
  const line = JSON.stringify({
    time: new Date().toISOString(),
    tool,
    args,
    scope,
    outcome,
  });
  console.error(line);
  // Claude Code does not show stderr, so the audit log can also go to a file.
  if (AUDIT_FILE) await appendFile(AUDIT_FILE, `${line}\n`);
  return result;
}

/** API errors go back to the LLM as they are: they say what to do next. */
async function callApi(
  path: string,
  method: 'GET' | 'POST' = 'GET',
): Promise<ToolResult> {
  let response: Response;
  let body: string;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.text();
  } catch (error) {
    console.error(`${method} ${path} failed:`, error);
    return toolError(
      `Không gọi được TravelMate API tại ${API_URL}. Hãy báo người dùng kiểm tra API đã chạy chưa (npm run start:dev trong backend). Không tự đoán dữ liệu.`,
    );
  }
  if (!response.ok) return toolError(body || `HTTP ${response.status}`);
  return { content: [{ type: 'text' as const, text: body }] };
}

function createServer() {
  const server = new McpServer({ name: 'travelmate', version: '0.2.0' });

  server.registerTool(
    'search_hotels',
    {
      title: 'Tìm khách sạn',
      description:
        'Tìm khách sạn đang có trong TravelMate theo thành phố và khoảng giá, giá thấp xếp trước. Dùng tool này cho mọi câu hỏi về TravelMate có khách sạn nào, ở đâu, giá bao nhiêu, có tiện nghi gì. Chỉ những khách sạn được trả về là có thật; items rỗng nghĩa là không có khách sạn phù hợp. Nếu total lớn hơn số items thì danh sách chưa đủ, hãy tăng limit hoặc lọc hẹp hơn.',
      inputSchema: z.strictObject({
        city: z
          .string()
          .optional()
          .describe(
            'Tên thành phố, có dấu hay không dấu đều được, ví dụ "Đà Nẵng". Bỏ trống để tìm mọi thành phố.',
          ),
        minPrice: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe('Giá thấp nhất mỗi đêm, đơn vị VND, tính cả mức này'),
        maxPrice: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe(
            'Giá cao nhất mỗi đêm, đơn vị VND, tính cả mức này. "1 triệu" là 1000000.',
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe('Số khách sạn tối đa trả về, mặc định 20'),
      }),
      annotations: readOnly,
    },
    (filters) =>
      guarded('search_hotels', 'hotels:read', filters, () => {
        const query = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
          if (value !== undefined) query.set(name, String(value));
        }
        return callApi(`/hotels?${query}`);
      }),
  );

  server.registerTool(
    'get_booking',
    {
      title: 'Xem booking',
      description:
        'Xem một booking theo mã: trạng thái (CONFIRMED hoặc CANCELLED), khách sạn, ngày nhận và trả phòng, số đêm, tổng tiền VND, tên và email khách. Cần đúng mã booking; nếu người dùng chưa cho mã thì hỏi lại, không đoán. Tool này chỉ xem, không đặt hay hủy được.',
      inputSchema: z.strictObject({
        id: bookingId,
      }),
      annotations: readOnly,
    },
    ({ id }) =>
      guarded('get_booking', 'bookings:read', { id }, () =>
        callApi(`/bookings/${id}`),
      ),
  );

  server.registerTool(
    'cancel_booking',
    {
      title: 'Hủy booking',
      description:
        'Hủy một booking theo mã. Không hoàn tác được. Chỉ dùng khi người dùng yêu cầu hủy và đã nói đúng mã booking; nếu họ chỉ mô tả booking ("cái ở Đà Nẵng") thì hỏi lại mã, không tự chọn. Không dùng để xem trạng thái hay trả lời câu hỏi về việc hủy, việc đó là của get_booking. Lỗi BOOKING_ALREADY_CANCELLED nghĩa là booking đã hủy từ trước, không cần gọi lại.',
      inputSchema: z.strictObject({ id: bookingId }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ id }) =>
      guarded('cancel_booking', 'bookings:cancel', { id }, () =>
        callApi(`/bookings/${id}/cancel`, 'POST'),
      ),
  );

  // A resource is data the host attaches to the conversation; the model does not call it.
  server.registerResource(
    'api-contract',
    'travelmate://api-contract',
    {
      title: 'TravelMate API contract',
      description: 'Contract của API: endpoint, mã lỗi, quy ước dữ liệu',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: await readFile(CONTRACT, 'utf8'),
        },
      ],
    }),
  );

  // A prompt is a template the person picks, in Claude Code as a slash command.
  server.registerPrompt(
    'compare-hotels',
    {
      title: 'So sánh khách sạn',
      description: 'So sánh khách sạn ở một thành phố trong một mức giá',
      argsSchema: z.object({
        city: z.string().describe('Thành phố, ví dụ Đà Nẵng'),
        maxPrice: z.string().describe('Giá tối đa mỗi đêm, VND'),
      }),
    },
    ({ city, maxPrice }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: `Tìm khách sạn TravelMate ở ${city} giá tối đa ${maxPrice} VND mỗi đêm. Lập bảng so sánh giá, điểm đánh giá, tiện nghi, rồi gợi ý một khách sạn kèm lý do. Chỉ dùng dữ liệu tool trả về.`,
          },
        },
      ],
    }),
  );

  return server;
}

serveStdio(createServer);
console.error(
  `TravelMate MCP server ready, using ${API_URL}, scopes: ${[...GRANTED].join(', ') || 'none'}`,
);
