// Sits between the web app and the API. The browser never calls the API, so
// page.route() cannot break those calls; tests ask this proxy to do it.
//
//   POST /__faults { method, contains, mode }   breaks the next matching call
//     "refuse"         the API never sees the request
//     "lose-response"  the API handles it, the web app never hears back
//   GET  /__calls?method=&contains=             calls seen so far
//
// `contains` is looked up in the decoded URL and in the body. Use a value that
// is unique to the test, because tests run in parallel.
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT);
const UPSTREAM = process.env.UPSTREAM;

const faults = [];
const calls = [];

const matches = (call, { method, contains }) =>
  call.method === method && (call.url.includes(contains) || call.body.includes(contains));

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks);
  const url = new URL(request.url, 'http://localhost');
  const json = (body) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };

  if (url.pathname === '/__faults') {
    faults.push(JSON.parse(raw.toString()));
    return json({ ok: true });
  }
  if (url.pathname === '/__calls') {
    const filter = Object.fromEntries(url.searchParams);
    return json(calls.filter((call) => matches(call, filter)));
  }

  const call = {
    method: request.method,
    url: url.pathname + [...url.searchParams].map(([key, value]) => ` ${key}=${value}`).join(''),
    body: raw.toString(),
    idempotencyKey: request.headers['idempotency-key'] ?? null,
    status: null,
    responseBody: null,
  };
  calls.push(call);
  const index = faults.findIndex((fault) => matches(call, fault));
  const mode = index === -1 ? null : faults.splice(index, 1)[0].mode;
  if (mode === 'refuse') return request.socket.destroy();

  try {
    const { host, connection, 'content-length': _, 'transfer-encoding': __, ...headers } = request.headers;
    const upstream = await fetch(UPSTREAM + request.url, {
      method: request.method,
      headers,
      body: raw.length ? raw : undefined,
    });
    call.status = upstream.status;
    call.responseBody = await upstream.text();
    if (mode === 'lose-response') return request.socket.destroy();
    response.writeHead(upstream.status, {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
    });
    response.end(call.responseBody);
  } catch (error) {
    console.error(`${request.method} ${request.url}:`, error);
    request.socket.destroy();
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Fault proxy ready on ${PORT}`));
