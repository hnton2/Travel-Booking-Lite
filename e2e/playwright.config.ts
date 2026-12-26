import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import { ALLOWED_ORIGIN, API_URL, ports, PROXY_URL, WEB_URL } from './tests/support/env.ts';

const here = import.meta.dirname;
const backend = resolve(here, '../backend');
const frontend = resolve(here, '../frontend');

// Only the main process starts servers, so argv is reliable here.
const apiOnly = process.argv.includes('--project=api');

/** PGlite by default; E2E_DB=supabase uses local Supabase and backend/.env. */
function databaseEnv() {
  if (process.env.E2E_DB !== 'supabase') {
    return { SUPABASE_URL: `http://127.0.0.1:${ports.db}`, SUPABASE_SECRET_KEY: 'e2e-only' };
  }
  const file = resolve(backend, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  const { SUPABASE_URL = '', SUPABASE_SECRET_KEY = '' } = process.env;
  // The suite writes bookings: never let it reach a hosted project.
  const { hostname } = new URL(SUPABASE_URL);
  if (!['127.0.0.1', 'localhost'].includes(hostname)) {
    throw new Error(`E2E only runs on local Supabase, not ${hostname}`);
  }
  return { SUPABASE_URL, SUPABASE_SECRET_KEY };
}

const server = (name: string, url: string, command: string, cwd: string, env: Record<string, string>) => ({
  name,
  url,
  command,
  cwd,
  env,
  timeout: 60_000,
  reuseExistingServer: false,
  stdout: 'ignore' as const,
  stderr: 'pipe' as const,
});

export default defineConfig({
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A retry would hide flakiness. A flaky test is a bug to fix.
  retries: 0,
  failOnFlakyTests: true,
  reporter: [['list'], ['html', { open: 'never' }], ['./stack/coverage-reporter.mjs']],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'api', testDir: 'tests/api', use: { baseURL: API_URL } },
    {
      name: 'bdd',
      testDir: defineBddConfig({
        features: 'tests/bdd/features/**/*.feature',
        steps: 'tests/bdd/steps/**/*.ts',
      }),
      use: { ...devices['Desktop Chrome'], baseURL: WEB_URL, locale: 'vi-VN' },
    },
  ],
  // The mutation checks start their own servers.
  webServer: process.env.E2E_EXTERNAL_STACK ? [] : [
    ...(process.env.E2E_DB === 'supabase'
      ? []
      : [server('db', `http://127.0.0.1:${ports.db}/ready`, 'node stack/database.mjs', here, { PORT: String(ports.db) })]),
    server('api', `${API_URL}/api/health`, 'node dist/main.js', backend, {
      ...databaseEnv(),
      PORT: String(ports.api),
      CORS_ORIGINS: ALLOWED_ORIGIN,
    }),
    ...(apiOnly
      ? []
      : [
          server('proxy', `${PROXY_URL}/__calls`, 'node stack/fault-proxy.mjs', here, {
            PORT: String(ports.proxy),
            UPSTREAM: API_URL,
          }),
          server('web', WEB_URL, `node node_modules/next/dist/bin/next start -p ${ports.web}`, frontend, {
            API_URL: `${PROXY_URL}/api`,
          }),
        ]),
  ],
});
