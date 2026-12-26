// Do the API tests notice when a business rule breaks? Breaks one rule at a time
// in a copy of the built API and expects the API suite to fail. Source code and
// backend/dist itself are never touched. Run `npm run build:apps` first.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BACKEND, checkMutants, cleanUp, HERE, mutate, runTests, start, stop } from './mutation-lib.mjs';

const DIST = join(BACKEND, 'dist');
const COPIES = join(DIST, '.mutants');
const DB_URL = 'http://127.0.0.1:4399';

const BOOKINGS = 'bookings/bookings.service.js';
const HOTELS = 'hotels/hotels.service.js';
const MUTANTS = [
  { name: 'control', rule: 'nothing broken: the suite must pass' },
  { name: 'past-dates', rule: 'check-in may not be in the past', file: BOOKINGS, from: 'checkIn < today', to: 'false' },
  { name: 'same-day', rule: 'check-out is after check-in', file: BOOKINGS, from: 'checkOut <= checkIn', to: 'checkOut < checkIn' },
  { name: 'key-mismatch', rule: 'a key is not reused for another guest', file: BOOKINGS, from: 'booking.guestEmail === input.guestEmail', to: 'true' },
  { name: 'race', rule: 'simultaneous retries get the winner', file: BOOKINGS, from: 'error.code === UNIQUE_VIOLATION', to: 'false' },
  { name: 'cancel-twice', rule: 'only a confirmed booking is cancelled', file: BOOKINGS, from: ".eq('status', 'CONFIRMED')", to: '' },
  { name: 'max-price', rule: 'maxPrice is inclusive', file: HOTELS, from: "request.lte('price_per_night', query.maxPrice)", to: "request.lte('price_per_night', query.maxPrice - 1)" },
  { name: 'order', rule: 'cheapest hotel first', file: HOTELS, from: ".order('price_per_night')", to: '' },
  { name: 'leak', rule: 'internal fields stay out of replies', file: BOOKINGS, from: "'id, status,", to: "'id, idempotency_key, status," },
  { name: 'whitelist', rule: 'unknown fields are rejected', file: 'common/validation.pipe.js', from: 'forbidNonWhitelisted: true', to: 'forbidNonWhitelisted: false' },
];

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
