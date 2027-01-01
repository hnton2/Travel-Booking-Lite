import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import * as z from 'zod';
import type { Tool } from './loop.ts';
import { canWrite, type ModeName, modeOf } from './runtime.ts';

const SERVER = resolve(import.meta.dirname, '../../mcp/mcp-server.ts');
const TIMEOUT_MS = 10_000;

export interface Guest {
  name: string;
  email: string;
}

export interface Hotel {
  id: string;
  name: string;
  city: string;
  pricePerNight: number;
}

export interface Booking {
  id: string;
  status: 'CONFIRMED' | 'CANCELLED';
  hotel: { id: string; name: string; city: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  pricePerNight: number;
  totalPrice: number;
  guestName: string;
  guestEmail: string;
}

/** Plain calls to the API, for code that checks the agent instead of asking it. */
export function travelmateApi(apiUrl: string) {
  const get = async <T>(path: string): Promise<T | null> => {
    const response = await fetch(`${apiUrl}${path}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
    return (await response.json()) as T;
  };
  return {
    hotel: (id: string) => get<Hotel>(`/hotels/${encodeURIComponent(id)}`),
    booking: (id: string) =>
      get<Booking>(`/bookings/${encodeURIComponent(id)}`),
    createBooking: (body: object, idempotencyKey: string) =>
      fetch(`${apiUrl}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
  };
}

export type TravelmateApi = ReturnType<typeof travelmateApi>;

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có dạng YYYY-MM-DD');

const BookingInput = z.strictObject({
  hotelId: z
    .string()
    .regex(
      /^HT-\d+$/,
      'Mã khách sạn có dạng HT-001, lấy từ kết quả search_hotels',
    )
    .describe('Mã khách sạn lấy từ search_hotels, ví dụ HT-001'),
  checkIn: date.describe('Ngày nhận phòng, YYYY-MM-DD'),
  checkOut: date.describe('Ngày trả phòng, YYYY-MM-DD'),
});

const fail = (content: string) => ({ isError: true, content });

/**
 * Connects what one mode needs for one guest: the MCP server from T02, plus booking, which
 * belongs to the agent because it needs the guest and an idempotency key. The model gives
 * neither.
 */
export async function connectTools(options: {
  apiUrl: string;
  guest: Guest;
  mode: ModeName;
  /** Off unless the person who starts the agent says so. */
  allowWrites?: boolean;
}): Promise<{ tools: Tool[]; close: () => Promise<void> }> {
  const { apiUrl, guest, mode } = options;
  const api = travelmateApi(apiUrl);
  // The API has no login, so an agent never writes through a deployed one. A local API can
  // still use a hosted database, which cannot be seen from here: hence the explicit switch.
  const { hostname } = new URL(apiUrl);
  const writes = canWrite(mode);
  if (writes && options.allowWrites !== true)
    throw new Error(
      `Chế độ ${mode} đặt phòng thật. Đặt TRAVELMATE_AGENT_WRITES=1 nếu API đang dùng Supabase local.`,
    );
  if (writes && !['127.0.0.1', 'localhost'].includes(hostname))
    throw new Error(
      `Chế độ ${mode} chỉ chạy với API ở localhost, không phải ${hostname}`,
    );

  const client = new Client({ name: 'travelmate-agent', version: '0.1.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [SERVER],
      env: {
        TRAVELMATE_API_URL: apiUrl,
        TRAVELMATE_SCOPES: modeOf(mode).scopes.join(','),
      },
      stderr: 'ignore',
    }),
  );

  /** The API shows any booking to anyone, so the agent checks whose it is. */
  async function ownBookingOnly({ id }: Record<string, unknown>) {
    if (typeof id !== 'string' || !/^BK-\d+$/.test(id)) return null; // the server explains
    const booking = await api.booking(id);
    if (!booking || booking.guestEmail === guest.email.toLowerCase())
      return null;
    return JSON.stringify({
      code: 'NOT_YOUR_BOOKING',
      message: `Booking ${id} không thuộc về khách đang đăng nhập nên không xem và không hủy được. Hãy nói khách kiểm tra lại mã.`,
    });
  }

  const { tools: listed } = await client.listTools();
  const tools = listed
    .filter((tool) => tool.name in modeOf(mode).tools)
    .map((tool): Tool => ({
      name: tool.name,
      description: tool.description ?? '',
      inputSchema: tool.inputSchema,
      // No annotation means the tool may write, so it needs an approval.
      readOnly: tool.annotations?.readOnlyHint === true,
      check: tool.name.endsWith('_booking') ? ownBookingOnly : undefined,
      async run(input) {
        const result = await client.callTool({
          name: tool.name,
          arguments: input,
        });
        return {
          isError: result.isError ?? false,
          content: result.content
            .map((part) => (part.type === 'text' ? part.text : ''))
            .join('\n'),
        };
      },
    }));

  if ('create_booking' in modeOf(mode).tools) {
    tools.push({
      name: 'create_booking',
      description:
        'Đặt một phòng cho khách đang đăng nhập. Chỉ dùng khi khách yêu cầu đặt và đã biết đủ khách sạn, ngày nhận, ngày trả; thiếu thì hỏi lại, không đoán. Tên và email khách do hệ thống điền. Server tự tính tiền. Không dùng để giữ chỗ hay để thử.',
      inputSchema: z.toJSONSchema(BookingInput),
      readOnly: false,
      async run(input, { idempotencyKey }) {
        const parsed = BookingInput.safeParse(input);
        if (!parsed.success) return fail(z.prettifyError(parsed.error));
        const response = await api.createBooking(
          { ...parsed.data, guestName: guest.name, guestEmail: guest.email },
          idempotencyKey,
        );
        return { isError: !response.ok, content: await response.text() };
      },
    });
  }
  return { tools, close: () => client.close() };
}
