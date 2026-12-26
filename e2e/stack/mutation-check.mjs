// Do the API tests notice when a business rule breaks? Breaks one rule at a time
// in a copy of the built API and expects the API suite to fail. Source code and
// backend/dist itself are never touched. Run `npm run build:apps` first.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BACKEND, checkMutants, cleanUp, HERE, mutate, runTests, start, stop } from './mutation-lib.mjs';
import { API_MUTANTS as MUTANTS } from './mutants.mjs';

const DIST = join(BACKEND, 'dist');
const COPIES = join(DIST, '.mutants');
const DB_URL = 'http://127.0.0.1:4399';

function prepare(mutant) {
  const copy = join(COPIES, mutant.name);
  for (const entry of readdirSync(DIST)) {
    if (entry !== '.mutants') cpSync(join(DIST, entry), join(copy, entry), { recursive: true });
  }
  if (!mutant.file) return;
  const path = join(copy, mutant.file);
  writeFileSync(path, mutate(readFileSync(path, 'utf8'), mutant));
}

async function run({ name, file }, index) {
  const base = 4400 + index * 10;
  const api = await start(
    [`dist/.mutants/${name}/main.js`],
    BACKEND,
    { PORT: String(base + 1), SUPABASE_URL: DB_URL, SUPABASE_SECRET_KEY: 'e2e-only', CORS_ORIGINS: 'http://localhost:3001' },
    `http://127.0.0.1:${base + 1}/api/health`,
  );
  try {
    // One failure is enough to catch a mutant; the control runs in full.
    const args = ['--project=api', '--workers=1', ...(file ? ['--max-failures=1'] : [])];
    return await runTests(name, args, { E2E_PORT_BASE: String(base) });
  } finally {
    await stop(api);
  }
}

try {
  MUTANTS.forEach(prepare);
  // One database for all: every test creates its own data.
  await start(['stack/database.mjs'], HERE, { PORT: '4399' }, `${DB_URL}/ready`);
  await checkMutants(MUTANTS, run);
} finally {
  await cleanUp(COPIES);
}
