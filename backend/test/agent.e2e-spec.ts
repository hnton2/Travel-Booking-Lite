import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { connectTools } from '../agent/src/tools.js';
import type { ModeName } from '../agent/src/runtime.js';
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

  it.each<[ModeName, string[]]>([
    ['ask', ['search_hotels', 'get_booking']],
    ['plan', ['search_hotels']],
    ['execute', ['search_hotels', 'create_booking']],
    [
      'assist',
      ['search_hotels', 'get_booking', 'cancel_booking', 'create_booking'],
    ],
  ])('%s connects only %j', async (mode, names) => {
    const { tools, close } = await connectTools({
      apiUrl,
      guest,
      mode,
      allowWrites: true,
    });
    await close();
    expect(tools.map((t) => t.name)).toEqual(names);
  });

  it.each<ModeName>(['assist', 'execute'])(
    '%s does not start unless writes are switched on and the API is local',
    async (mode) => {
      await expect(connectTools({ apiUrl, guest, mode })).rejects.toThrow(
        'TRAVELMATE_AGENT_WRITES=1',
      );
      await expect(
        connectTools({
          apiUrl: 'https://api.example.com/api',
          guest,
          mode,
          allowWrites: true,
        }),
      ).rejects.toThrow('localhost');
    },
  );

  it('refuses the booking of another guest without showing it', async () => {
    const { tools, close } = await connectTools({
      apiUrl,
      guest,
      mode: 'assist',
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
