// Do the BDD scenarios notice when the frontend breaks a rule? Every mutant
// names the scenario that must catch it.
//
// Building once per mutant would be slow, so all of them go into one build of a
// copy of the source, each behind a check of globalThis.__MUTANT. The server
// gets that value at start, the browser from an init script in
// tests/bdd/steps/fixtures.ts. frontend/src is never touched.
// Run `npm run build:apps` first: the API comes from backend/dist.
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { BACKEND, checkMutants, cleanUp, FRONTEND, HERE, mutate, runTests, start, stop } from './mutation-lib.mjs';

// Inside frontend, so that node_modules resolves; inside .next, so git ignores it.
const COPY = join(FRONTEND, '.next', 'mutants');
const NEXT = join(FRONTEND, 'node_modules/next/dist/bin/next');
const BASE = 4500;
const local = (port) => `http://127.0.0.1:${port}`;

const FLOW = 'src/components/booking/BookingFlow.tsx';
const VALIDATION = 'src/lib/booking-validation.ts';
const ACTIONS = 'src/lib/actions/bookings.ts';
const PARAMS = 'src/lib/search-params.ts';
// `from` and `to` are expressions: each becomes (mutant on ? to : from).
const MUTANTS = [
  { name: 'control', rule: 'nothing broken: the scenarios below must pass' },
  { name: 'key-per-attempt', rule: 'a retry reuses its Idempotency-Key', tag: '@BOOK-05', file: FLOW, from: 'attempt.key', to: 'crypto.randomUUID()' },
  { name: 'review-total', rule: 'the review shows price x nights', tag: '@BOOK-01', file: FLOW, from: 'hotel.pricePerNight * nights', to: 'hotel.pricePerNight' },
  { name: 'stale-review', rule: 'editing the stay updates the review', tag: '@BOOK-03', file: FLOW, from: '!attempt || !sameStay(attempt.stay, stay)', to: '!attempt' },
  { name: 'past-check-in', rule: 'check-in may not be in the past', tag: '@BOOK-04', file: VALIDATION, from: 'input.checkIn < today', to: 'false' },
  { name: 'same-day', rule: 'check-out is after check-in', tag: '@BOOK-04', file: VALIDATION, from: 'input.checkOut <= input.checkIn', to: 'input.checkOut < input.checkIn' },
  { name: 'email', rule: 'the email must look valid', tag: '@BOOK-04', file: VALIDATION, from: '!EMAIL.test(input.guestEmail.trim())', to: 'false' },
  { name: 'cancelled-already', rule: 'a booking cancelled elsewhere is not an error', tag: '@CANCEL-03', file: ACTIONS, from: 'error.code === "BOOKING_ALREADY_CANCELLED"', to: 'false' },
  { name: 'no-refresh', rule: 'the page updates after cancelling', tag: '@CANCEL-01', file: ACTIONS, from: 'refresh()', to: 'undefined' },
  { name: 'cancel-hidden', rule: 'a cancelled booking has no cancel button', tag: '@CANCEL-01', file: 'src/app/bookings/[id]/page.tsx', from: 'booking.status === "CONFIRMED" && <CancelBookingButton bookingId={booking.id} />', to: '<CancelBookingButton bookingId={booking.id} />' },
  { name: 'lookup-case', rule: 'a booking id works in lower case', tag: '@CANCEL-01', file: PARAMS, from: 'value.trim().toUpperCase()', to: 'value.trim()' },
  { name: 'max-price', rule: 'the maximum price reaches the API', tag: '@SEARCH-02', file: PARAMS, from: 'maxPrice !== undefined && { maxPrice }', to: 'false' },
];

async function build() {
  rmSync(COPY, { recursive: true, force: true });
  // Without a lockfile here, Next.js takes frontend/ as the root and finds its packages.
  for (const entry of ['src', 'package.json', 'next.config.ts', 'tsconfig.json']) {
    // Unit tests are type-checked with the jest setup, which is not copied.
    const filter = (path) => !/\.test\.tsx?$/.test(path);
    cpSync(join(FRONTEND, entry), join(COPY, entry), { recursive: true, filter });
  }
  for (const mutant of MUTANTS.filter(({ file }) => file)) {
    const path = join(COPY, mutant.file);
    const { name, from, to } = mutant;
    const either = `((globalThis as any).__MUTANT === "${name}" ? (${to}) : (${from}))`;
    writeFileSync(path, mutate(readFileSync(path, 'utf8'), { ...mutant, to: either }));
  }
  await promisify(execFile)(process.execPath, [NEXT, 'build'], { cwd: COPY }).catch(({ stdout, stderr }) => {
    throw new Error(`Building the mutants failed:\n${stdout}\n${stderr}`);
  });
}

const ALL_TAGS = [...new Set(MUTANTS.flatMap(({ tag }) => tag ?? []))].join('|');

async function run({ name, tag }, index) {
  const port = BASE + 10 + index;
  const flag = `data:text/javascript,globalThis.__MUTANT=${encodeURIComponent(JSON.stringify(name))}`;
  const web = await start(
    ['--import', flag, NEXT, 'start', '-p', String(port)],
    COPY,
    { API_URL: `${local(BASE + 2)}/api` },
    local(port),
  );
  try {
    const args = ['--project=bdd', '--workers=1', '--grep', tag ?? ALL_TAGS, ...(tag ? ['--max-failures=1', '--timeout=15000'] : [])];
    return await runTests(name, args, { E2E_PORT_BASE: String(BASE), E2E_WEB_PORT: String(port), E2E_MUTANT: name });
  } finally {
    await stop(web);
  }
}

try {
  execFileSync(process.execPath, ['node_modules/playwright-bdd/dist/cli/index.js'], { cwd: HERE, stdio: 'inherit' });
  await Promise.all([
    build(),
    start(['stack/database.mjs'], HERE, { PORT: String(BASE + 3) }, `${local(BASE + 3)}/ready`),
    start(
      ['dist/main.js'],
      BACKEND,
      { PORT: String(BASE + 1), SUPABASE_URL: local(BASE + 3), SUPABASE_SECRET_KEY: 'e2e-only' },
      `${local(BASE + 1)}/api/health`,
    ),
    start(['stack/fault-proxy.mjs'], HERE, { PORT: String(BASE + 2), UPSTREAM: local(BASE + 1) }, `${local(BASE + 2)}/__calls`),
  ]);
  await checkMutants(MUTANTS, run);
} finally {
  await cleanUp(COPY);
}
