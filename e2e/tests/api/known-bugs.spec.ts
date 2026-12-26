import { expect, test } from '../support/api.ts';
import { API_URL } from '../support/env.ts';
import { bookingInput } from '../support/data.ts';

// Each test states the correct behaviour and is expected to fail today. When
// the bug is fixed the suite turns red here: move the test to its own file and
// drop test.fail(). Do not use this file to silence a new failure.

// No contract check here: any 4xx with the standard body would be a fix.
test('BUG: a NUL character in guestName is a client error, not a 500', async ({ request }) => {
  test.fail();
  const response = await request.post(`${API_URL}/api/bookings`, {
    data: bookingInput({ guestName: 'a\u0000b' }),
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  expect(response.status()).toBe(400);
});

test('BUG: a blank maxPrice does not mean "at most 0 VND"', async ({ request }) => {
  test.fail();
  const response = await request.get(`${API_URL}/api/hotels?maxPrice=%20`);
  // Either ignored like an empty value, or rejected; never an empty list.
  const { total } = await response.json();
  expect(response.status() === 400 || total === 10).toBe(true);
});
