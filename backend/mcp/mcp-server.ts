import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod';

// Lets an LLM look things up in TravelMate. Every tool is read-only and only
// forwards to the HTTP API, so the rules and error messages live in one place.
//
// stdout carries the protocol: log with console.error, never console.log.

const API_URL = (
  process.env.TRAVELMATE_API_URL ?? 'http://localhost:3000/api'
).replace(/\/+$/, '');

const TIMEOUT_MS = 10_000;

const readOnly = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

function toolError(text: string) {
  return { content: [{ type: 'text' as const, text }], isError: true };
}

/** API errors go back to the LLM as they are: they say what to do next. */
async function callApi(path: string) {
  let response: Response;
  let body: string;
  try {
    response = await fetch(`${API_URL}${path}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.text();
  } catch (error) {
    console.error(`GET ${path} failed:`, error);
    return toolError(
      `Không gọi được TravelMate API tại ${API_URL}. Hãy báo người dùng kiểm tra API đã chạy chưa (npm run start:dev trong backend). Không tự đoán dữ liệu.`,
    );
  }
  if (!response.ok) return toolError(body || `HTTP ${response.status}`);
  return { content: [{ type: 'text' as const, text: body }] };
}

function createServer() {
  const server = new McpServer({ name: 'travelmate', version: '0.1.0' });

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
    (filters) => {
      const query = new URLSearchParams();
      for (const [name, value] of Object.entries(filters)) {
        if (value !== undefined) query.set(name, String(value));
      }
      return callApi(`/hotels?${query}`);
    },
  );

  server.registerTool(
    'get_booking',
    {
      title: 'Xem booking',
      description:
        'Xem một booking theo mã: trạng thái (CONFIRMED hoặc CANCELLED), khách sạn, ngày nhận và trả phòng, số đêm, tổng tiền VND, tên và email khách. Cần đúng mã booking; nếu người dùng chưa cho mã thì hỏi lại, không đoán. Tool này chỉ xem, không đặt hay hủy được.',
      inputSchema: z.strictObject({
        id: z
          .string()
          .regex(/^BK-\d+$/)
          .describe('Mã booking, dạng BK- rồi tới số, ví dụ BK-102'),
      }),
      annotations: readOnly,
    },
    ({ id }) => callApi(`/bookings/${id}`),
  );

  return server;
}

serveStdio(createServer);
console.error(`TravelMate MCP server ready, using ${API_URL}`);
