// Ports differ from the dev servers' on purpose: a dev server may point at the
// shared database, and this suite writes data.
const base = Number(process.env.E2E_PORT_BASE ?? 4300);

export const ports = {
  web: Number(process.env.E2E_WEB_PORT ?? base),
  api: base + 1,
  proxy: base + 2,
  db: base + 3,
};

const local = (port: number) => `http://127.0.0.1:${port}`;

export const WEB_URL = local(ports.web);
export const API_URL = local(ports.api);
export const PROXY_URL = local(ports.proxy);
/** An origin the API must accept from browsers. */
export const ALLOWED_ORIGIN = 'http://localhost:3001';
