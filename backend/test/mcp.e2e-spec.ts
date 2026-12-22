import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { createTestApp } from './create-test-app.js';

const SERVER = resolve(import.meta.dirname, '../mcp/mcp-server.ts');

/** Starts the server the way Claude Code does: a child process over stdio. */
async function connect(apiUrl: string): Promise<Client> {
  const client = new Client({ name: 'e2e', version: '0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [SERVER],
      env: { TRAVELMATE_API_URL: apiUrl },
      stderr: 'ignore',
    }),
  );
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

  beforeAll(async () => {
    app = await createTestApp();
    const server = await app.listen(0, '127.0.0.1');
    const { port } = server.address() as AddressInfo;
    client = await connect(`http://127.0.0.1:${port}/api/`);
  });

  afterAll(async () => {
    await client?.close();
    await app?.close();
  });

  it('offers exactly two read-only tools', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual([
      'search_hotels',
      'get_booking',
    ]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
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
    ['get_booking', { id: '../hotels' }],
    ['search_hotels', { price: 1000000 }],
  ])('rejects bad arguments for %s', async (name, args) => {
    const { isError } = await call(client, name, args);
    expect(isError).toBe(true);
  });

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
});
