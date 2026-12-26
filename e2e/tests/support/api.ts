import { randomUUID } from 'node:crypto';
import { type APIRequestContext, type APIResponse, test as base } from '@playwright/test';
import { Contract } from './contract.ts';
import { API_URL } from './env.ts';

export interface Reply {
  status: number;
  // Tests assert the shape; the contract check has already validated it.
  body: any;
}

/** Calls the API like any client. Every reply is checked against OpenAPI. */
export class Api {
  constructor(
    private readonly request: APIRequestContext,
    private readonly contract: Contract,
  ) {}

  health(): Promise<Reply> {
    return this.check('get', '/api/health', this.request.get(`${API_URL}/api/health`));
  }

  searchHotels(query: Record<string, string | number> = {}): Promise<Reply> {
    return this.check('get', '/api/hotels', this.request.get(`${API_URL}/api/hotels`, { params: query }));
  }

  getHotel(id: string): Promise<Reply> {
    return this.check('get', '/api/hotels/{id}', this.request.get(`${API_URL}/api/hotels/${id}`));
  }

  /** Pass `key: null` to leave the Idempotency-Key header out. */
  createBooking(input: object, key: string | null = randomUUID()): Promise<Reply> {
    return this.check(
      'post',
      '/api/bookings',
      this.request.post(`${API_URL}/api/bookings`, {
        data: input,
        headers: key === null ? {} : { 'Idempotency-Key': key },
      }),
    );
  }

  getBooking(id: string): Promise<Reply> {
    return this.check('get', '/api/bookings/{id}', this.request.get(`${API_URL}/api/bookings/${id}`));
  }

  cancelBooking(id: string): Promise<Reply> {
    return this.check(
      'post',
      '/api/bookings/{id}/cancel',
      this.request.post(`${API_URL}/api/bookings/${id}/cancel`),
    );
  }

  private async check(method: string, path: string, pending: Promise<APIResponse>): Promise<Reply> {
    const response = await pending;
    const status = response.status();
    const body = await response.json();
    const covers = this.contract.assertMatches(method, path, status, body);
    // Read by stack/coverage-reporter.mjs.
    base.info().annotations.push({ type: 'covers', description: covers });
    return { status, body };
  }
}

export const test = base.extend<{ api: Api }, { contract: Contract }>({
  contract: [
    async ({}, use) => {
      await use(await Contract.load(`${API_URL}/docs-json`));
    },
    { scope: 'worker' },
  ],
  api: async ({ request, contract }, use) => {
    await use(new Api(request, contract));
  },
});

export { expect } from '@playwright/test';
