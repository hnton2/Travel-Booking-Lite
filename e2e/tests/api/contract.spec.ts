import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import openapiTS, { astToString } from 'openapi-typescript';
import { expect, test } from '../support/api.ts';
import { ALLOWED_ORIGIN, API_URL } from '../support/env.ts';

// Response bodies are checked against OpenAPI on every call, in support/api.ts.

test('every operation documents its replies and error codes', async ({ contract }) => {
  const documented = contract.documented();
  expect(documented.length).toBeGreaterThan(0);
  // stack/coverage-reporter.mjs checks that the suite exercised each of these.
  for (const description of documented) test.info().annotations.push({ type: 'documents', description });
});

test('the health check answers ok', { tag: '@smoke' }, async ({ api }) => {
  expect(await api.health()).toEqual({ status: 200, body: { status: 'ok' } });
});

test('the frontend types match the API contract', async () => {
  const file = resolve(import.meta.dirname, '../../../frontend/src/lib/api/schema.d.ts');
  const generated = astToString(await openapiTS(new URL(`${API_URL}/docs-json`)));
  // The CLI adds a header comment; compare from the first declaration on.
  const code = (text: string) => text.replaceAll('\r\n', '\n').slice(text.replaceAll('\r\n', '\n').indexOf('export ')).trim();
  expect(code(await readFile(file, 'utf8')), 'Run `npm run api:types` in frontend').toBe(code(generated));
});

for (const [name, method, path, body, status] of [
  ['unknown route', 'GET', '/api/nope', undefined, 404],
  ['malformed JSON', 'POST', '/api/bookings', '{bad', 400],
  ['malformed URL encoding', 'GET', '/api/bookings/%E0', undefined, 400],
] as const) {
  test(`${name} still gets the standard error body`, async () => {
    const response = await fetch(API_URL + path, {
      method,
      body,
      headers: { 'content-type': 'application/json', 'idempotency-key': 'x' },
    });
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      statusCode: status,
      code: expect.stringMatching(/^[A-Z_]+$/),
      message: expect.any(String),
    });
  });
}

test('CORS allows the configured origin only', async ({ request }) => {
  const allowOrigin = async (origin: string) =>
    (await request.get(`${API_URL}/api/health`, { headers: { origin } })).headers()['access-control-allow-origin'];
  expect(await allowOrigin(ALLOWED_ORIGIN)).toBe(ALLOWED_ORIGIN);
  expect(await allowOrigin('https://evil.example')).toBeUndefined();
});
