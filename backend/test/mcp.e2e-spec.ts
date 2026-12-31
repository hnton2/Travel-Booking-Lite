import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { SUPABASE, type Supabase } from '../src/supabase/supabase.module.js';
import { createTestApp } from './create-test-app.js';

const SERVER = resolve(import.meta.dirname, '../mcp/mcp-server.ts');

/** Starts the server the way Claude Code does: a child process over stdio. */
async function connect(
  apiUrl: string,
  env: Record<string, string> = {},
  log?: string[],
): Promise<Client> {
  const client = new Client({ name: 'e2e', version: '0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER],
    env: { TRAVELMATE_API_URL: apiUrl, ...env },
    stderr: log ? 'pipe' : 'ignore',
  });
  transport.stderr?.on('data', (chunk: Buffer) => log?.push(String(chunk)));
  await client.connect(transport);
  return client;
}

async function call(client: Client, name: string, args: object) {
  const result = await client.callTool({ name, arguments: { ...args } });
  const [content] = result.content;
  if (content?.type !== 'text') throw new Error('Expected text content');
  return { isError: result.isError ?? false, text: content.text };
}

describe('MCP server (e2e)', () => {
  let app: INestApplication<App>;
  let client: Client;
  let apiUrl: string;

  beforeAll(async () => {
    app = await createTestApp();
    const server = await app.listen(0, '127.0.0.1');
    const { port } = server.address() as AddressInfo;
    apiUrl = `http://127.0.0.1:${port}/api/`;
    client = await connect(apiUrl);
  });

  afterAll(async () => {
    await client?.close();
    await app?.close();
  });

  it('marks which tools only read and which one destroys', async () => {
    const { tools } = await client.listTools();
    expect(
      tools.map(({ name, annotations }) => [
        name,
        annotations?.readOnlyHint,
        annotations?.destructiveHint ?? false,
      ]),
    ).toEqual([
      ['search_hotels', true, false],
      ['get_booking', true, false],
      ['cancel_booking', false, true],
    ]);
  });

  it('offers the contract as a resource and a prompt to compare hotels', async () => {
    const { contents } = await client.readResource({
      uri: 'travelmate://api-contract',
    });
    expect(contents[0]).toMatchObject({
      text: expect.stringContaining('# TravelMate API contract'),
    });
    const { messages } = await client.getPrompt({
      name: 'compare-hotels',
      arguments: { city: 'Đà Nẵng', maxPrice: '1000000' },
    });
    expect(messages[0]?.content).toMatchObject({
      text: expect.stringContaining('Đà Nẵng'),
    });
  });

  it('finds the hotels in Đà Nẵng under 1 million', async () => {
    const { isError, text } = await call(client, 'search_hotels', {
      city: 'Đà Nẵng',
      maxPrice: 1000000,
    });
    expect(isError).toBe(false);
    const { items, total } = JSON.parse(text);
    expect(items.map((hotel: { id: string }) => hotel.id)).toEqual([
      'HT-002',
      'HT-001',
    ]);
    expect(total).toBe(2);
  });

  it('lists every hotel when no filter is given', async () => {
    const { text } = await call(client, 'search_hotels', {});
    expect(JSON.parse(text).total).toBe(10);
  });

  it('reads a booking', async () => {
    const { isError, text } = await call(client, 'get_booking', {
      id: 'BK-102',
    });
    expect(isError).toBe(false);
    expect(JSON.parse(text)).toMatchObject({
      id: 'BK-102',
      hotel: { name: 'Han River' },
    });
  });

  it('passes API errors on to the LLM', async () => {
    const { isError, text } = await call(client, 'get_booking', {
      id: 'BK-999',
    });
    expect(isError).toBe(true);
    expect(JSON.parse(text).code).toBe('BOOKING_NOT_FOUND');
  });

  it.each([
    ['get_booking', { id: '../hotels' }, 'BK-102'],
    ['cancel_booking', { id: '102' }, 'BK-102'],
    ['search_hotels', { price: 1000000 }, 'price'],
    ['search_hotels', { limit: 51 }, '50'],
  ])(
    'rejects bad arguments for %s %j and says what is wrong',
    async (name, args, hint) => {
      const { isError, text } = await call(client, name, args);
      expect(isError).toBe(true);
      expect(text).toContain(hint);
    },
  );

  it('says the API is unreachable instead of returning no hotels', async () => {
    const offline = await connect('http://127.0.0.1:1/api');
    try {
      const { isError, text } = await call(offline, 'search_hotels', {});
      expect(isError).toBe(true);
      expect(text).toContain('Không gọi được TravelMate API');
    } finally {
      await offline.close();
    }
  });

  describe('permissions', () => {
    const guestEmail = `e2e-${randomUUID()}@example.com`;
    let bookingId: string;
    const status = async () => {
      const { text } = await call(client, 'get_booking', { id: bookingId });
      return JSON.parse(text).status;
    };

    beforeAll(async () => {
      const response = await fetch(`${apiUrl}bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': randomUUID(),
        },
        body: JSON.stringify({
          hotelId: 'HT-001',
          checkIn: '2099-02-27',
          checkOut: '2099-03-02',
          guestName: 'Khách Test',
          guestEmail,
        }),
      });
      bookingId = (await response.json()).id;
    });

    afterAll(async () => {
      await app
        .get<Supabase>(SUPABASE)
        .from('bookings')
        .delete()
        .eq('guest_email', guestEmail)
        .throwOnError();
    });

    it('refuses to cancel by default, changes nothing and logs the refusal', async () => {
      const log: string[] = [];
      const readOnly = await connect(apiUrl, {}, log);
      try {
        const { isError, text } = await call(readOnly, 'cancel_booking', {
          id: bookingId,
        });
        expect(isError).toBe(true);
        expect(JSON.parse(text).code).toBe('PERMISSION_DENIED');
        expect(await status()).toBe('CONFIRMED');
        await vi.waitFor(() =>
          expect(log.join('')).toContain('"outcome":"denied"'),
        );
      } finally {
        await readOnly.close();
      }
    });

    it('checks the scope of every tool, not only the write one', async () => {
      const hotelsOnly = await connect(apiUrl, {
        TRAVELMATE_SCOPES: 'hotels:read',
      });
      try {
        const booking = await call(hotelsOnly, 'get_booking', { id: 'BK-102' });
        expect(JSON.parse(booking.text).code).toBe('PERMISSION_DENIED');
        const hotels = await call(hotelsOnly, 'search_hotels', {});
        expect(hotels.isError).toBe(false);
      } finally {
        await hotelsOnly.close();
      }
    });

    it('cancels when the scope is granted', async () => {
      const canCancel = await connect(apiUrl, {
        TRAVELMATE_SCOPES: 'bookings:read,bookings:cancel',
      });
      try {
        const { isError } = await call(canCancel, 'cancel_booking', {
          id: bookingId,
        });
        expect(isError).toBe(false);
        expect(await status()).toBe('CANCELLED');
      } finally {
        await canCancel.close();
      }
    });

    it.each([
      [
        'a password in the URL',
        { TRAVELMATE_API_URL: 'http://u:pw@127.0.0.1/api' },
      ],
      ['an unknown scope', { TRAVELMATE_SCOPES: 'bookings:*' }],
    ])('does not start with %s', async (_, env) => {
      await expect(connect(apiUrl, env)).rejects.toThrow();
    });

    it('never puts a secret from its environment or guest data in the log', async () => {
      const secret = `canary-${randomUUID()}`;
      const log: string[] = [];
      const server = await connect(
        apiUrl,
        { SUPABASE_SECRET_KEY: secret },
        log,
      );
      try {
        const results = [
          await call(server, 'get_booking', { id: bookingId }),
          await call(server, 'get_booking', { id: 'BK-999' }),
          await call(server, 'cancel_booking', { id: bookingId }),
        ];
        await vi.waitFor(() =>
          expect(log.join('').match(/"outcome"/g)).toHaveLength(3),
        );
        expect(JSON.stringify(results) + log.join('')).not.toContain(secret);
        expect(log.join('')).not.toContain(guestEmail);
      } finally {
        await server.close();
      }
    });
  });
});
