import { type APIRequestContext } from '@playwright/test';
import { createBdd, test as bddTest } from 'playwright-bdd';
import { mergeTests } from '@playwright/test';
import { test as apiTest } from '../../support/api.ts';
import { uniqueEmail } from '../../support/data.ts';
import { PROXY_URL } from '../../support/env.ts';

interface ProxyCall {
  status: number | null;
  responseBody: string | null;
}

/** Breaks and inspects the calls the web app makes to the API. */
export class Network {
  constructor(private readonly request: APIRequestContext) {}

  async breakNext(method: string, contains: string, mode: 'refuse' | 'lose-response'): Promise<void> {
    await this.request.post(`${PROXY_URL}/__faults`, { data: { method, contains, mode } });
  }

  async calls(method: string, contains: string): Promise<ProxyCall[]> {
    const response = await this.request.get(`${PROXY_URL}/__calls`, { params: { method, contains } });
    return response.json();
  }
}

/** What one scenario knows about its guest. */
export interface Guest {
  name: string;
  email: string;
  bookingId?: string;
  searchPath?: string;
}

export const test = mergeTests(bddTest, apiTest).extend<{ guest: Guest; network: Network }>({
  // Set only by stack/mutation-check-web.mjs, whose build reads it.
  context: async ({ context }, use) => {
    const mutant = process.env.E2E_MUTANT;
    if (mutant) {
      await context.addInitScript((name) => Object.assign(globalThis, { __MUTANT: name }), mutant);
    }
    await use(context);
  },
  guest: async ({}, use) => {
    await use({ name: 'Nguyễn Văn An', email: uniqueEmail() });
  },
  network: async ({ request }, use) => {
    await use(new Network(request));
  },
});

export const { Given, When, Then } = createBdd(test);
export { expect } from '@playwright/test';
