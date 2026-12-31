import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { connectTools } from '../agent/src/tools.js';
import { createTestApp } from './create-test-app.js';

const guest = { name: 'Nguyễn Văn An', email: 'an@example.com' };

describe('Agent tool belt (e2e)', () => {
  let app: INestApplication<App>;
  let apiUrl: string;

  beforeAll(async () => {
    app = await createTestApp();
    const server = await app.listen(0, '127.0.0.1');
    apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  afterAll(() => app?.close());

  it.each([
    ['by default', undefined, false],
    ['when switched on for a local API', true, true],
  ])('writes %s: %s → %s', async (_, allowWrites, expected) => {
    const { tools, close } = await connectTools({ apiUrl, guest, allowWrites });
    await close();
    const writes = tools.filter((t) => !t.readOnly).map((t) => t.name);
    expect(writes).toEqual(
      expected ? ['cancel_booking', 'create_booking'] : [],
    );
  });

  it('never writes through a deployed API, even when switched on', async () => {
    const { tools, close } = await connectTools({
      apiUrl: 'https://api.example.com/api',
      guest,
      allowWrites: true,
    });
    await close();
    expect(tools.every((t) => t.readOnly)).toBe(true);
  });

  it('refuses the booking of another guest without showing it', async () => {
    const { tools, close } = await connectTools({
      apiUrl,
      guest,
      allowWrites: true,
    });
    const check = (name: string, id: string) =>
      tools.find((t) => t.name === name)!.check!({ id });
    const refusals = await Promise.all([
      check('get_booking', 'BK-103'),
      check('cancel_booking', 'BK-103'),
    ]);
    const own = await check('get_booking', 'BK-101');
    await close();
    for (const refusal of refusals) {
      expect(refusal).toContain('NOT_YOUR_BOOKING');
      expect(refusal).not.toContain('binh@example.com');
    }
    expect(own).toBeNull();
  });
});
