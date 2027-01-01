import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CallModel, Tool } from './loop.ts';
import {
  createPlan,
  executePlan,
  loadState,
  type PlanDeps,
  type PlannedStep,
  planProblem,
  State,
} from './plan.ts';
import type { Booking, TravelmateApi } from './tools.ts';

const guest = { name: 'Khách', email: 'khach@example.com' };
const hotels = [
  { id: 'HT-004', name: 'Old Quarter Inn', city: 'Hà Nội', pricePerNight: 550 },
  { id: 'HT-005', name: 'West Lake', city: 'Hà Nội', pricePerNight: 560 },
  { id: 'HT-009', name: 'Pine Hill', city: 'Đà Lạt', pricePerNight: 720 },
];

/** The API with its real idempotency rules, in memory. */
function fakeApi() {
  const bookings = new Map<string, Booking>();
  const keys = new Map<string, { body: string; id: string }>();
  const posts: string[] = [];
  const prices = new Map(hotels.map((h) => [h.id, h.pricePerNight]));
  const json = (body: unknown, status = 201) =>
    new Response(JSON.stringify(body), { status });
  const api: TravelmateApi = {
    async hotel(id) {
      const hotel = hotels.find((h) => h.id === id);
      return hotel ? { ...hotel, pricePerNight: prices.get(id)! } : null;
    },
    async booking(id) {
      return bookings.get(id) ?? null;
    },
    async createBooking(body, key) {
      posts.push(key);
      const text = JSON.stringify(body);
      const known = keys.get(key);
      if (known && known.body !== text)
        return json({ code: 'IDEMPOTENCY_KEY_REUSED' }, 422);
      if (known) return json(bookings.get(known.id));
      const input = body as Record<
        'hotelId' | 'checkIn' | 'checkOut' | 'guestName' | 'guestEmail',
        string
      >;
      const hotel = hotels.find((h) => h.id === input.hotelId)!;
      const nights =
        (Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86_400_000;
      const pricePerNight = prices.get(hotel.id)!;
      const booking: Booking = {
        id: `BK-${bookings.size + 1}`,
        status: 'CONFIRMED',
        hotel,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        nights,
        pricePerNight,
        totalPrice: nights * pricePerNight,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
      };
      bookings.set(booking.id, booking);
      keys.set(key, { body: text, id: booking.id });
      return json(booking);
    },
  };
  return { api, bookings, keys, posts, prices };
}

const step = (
  city: string,
  checkIn: string,
  checkOut: string,
  maxPricePerNight: number,
): PlannedStep => ({
  title: `Ở ${city}`,
  doneWhen: {
    type: 'booking_confirmed',
    city,
    checkIn,
    checkOut,
    maxPricePerNight,
  },
});
const hanoi = step('Hà Nội', '2099-03-01', '2099-03-03', 600);
const dalat = step('Đà Lạt', '2099-03-03', '2099-03-05', 800);

/**
 * A model that does the obvious thing: submit the given plans in turn, then book the
 * only hotel of the city it is asked about, or report that it is too expensive.
 */
function obedientModel(
  plans: PlannedStep[][],
  prices: Map<string, number>,
): CallModel {
  let id = 0;
  const use = (name: string, input: object) => ({
    stopReason: 'tool_use',
    text: '',
    tokens: 10,
    costUsd: 0.001,
    toolCalls: [{ id: `c${++id}`, name, input: { ...input } }],
  });
  return async ({ messages, tools }) => {
    if (messages.length > 1)
      return {
        stopReason: 'end_turn',
        text: 'Xong',
        tokens: 10,
        costUsd: 0.001,
        toolCalls: [],
      };
    if (tools.some((t) => t.name === 'submit_plan'))
      return use('submit_plan', { steps: plans.shift() ?? [] });
    const [first] = messages;
    const text = first?.role === 'user' ? first.text : '';
    const [, city, checkIn, checkOut, cap] = text.match(
      /ở (.+), (\S+) đến (\S+), tối đa (\d+)/,
    )!;
    const hotel = hotels.find((h) => h.city === city)!;
    return prices.get(hotel.id)! > Number(cap)
      ? use('report_blocked', { reason: `${city} quá giá` })
      : use('create_booking', { hotelId: hotel.id, checkIn, checkOut });
  };
}

const searchHotels: Tool = {
  name: 'search_hotels',
  description: '',
  inputSchema: {},
  readOnly: true,
  run: async () => ({ isError: false, content: '{}' }),
};
const createBooking: Tool = {
  name: 'create_booking',
  description: '',
  inputSchema: {},
  readOnly: false,
  run: async () => {
    throw new Error('executePlan phải thay run bằng bản có checkpoint');
  },
};

async function setup(plans = [[hanoi, dalat]], maxTotal = 3000) {
  const fake = fakeApi();
  const file = join(mkdtempSync(join(tmpdir(), 'plan-')), 'state.json');
  const deps: PlanDeps = {
    callModel: obedientModel(plans, fake.prices),
    tools: [searchHotels, createBooking],
    api: fake.api,
    approved: true,
  };
  const state = await createPlan(
    { runId: 'r1', goal: 'đi chơi', guest, maxTotal },
    deps,
  );
  return { ...fake, file, deps, state };
}

it('plans, then books each step and saves it', async () => {
  const { state, file, deps, bookings, posts } = await setup();
  expect(state).toMatchObject({ status: 'awaiting_approval' });
  await executePlan(state, file, deps);
  expect(loadState(file)).toMatchObject({
    status: 'done',
    steps: [
      { id: 's1', status: 'done', bookingId: 'BK-1', totalPrice: 1100 },
      { id: 's2', status: 'done', bookingId: 'BK-2', totalPrice: 1440 },
    ],
  });
  expect(bookings.size).toBe(2);
  expect(posts).toEqual(['r1:s1', 'r1:s2']);
});

it('books nothing until a person approves the plan', async () => {
  const { state, file, deps, bookings } = await setup();
  await executePlan(state, file, { ...deps, approved: undefined });
  expect(state.status).toBe('awaiting_approval');
  expect(bookings.size).toBe(0);
});

it('does not call a run without a plan done, and keeps the reason', async () => {
  const { state, file, deps } = await setup([[]]);
  expect(state).toMatchObject({ status: 'needs_human', steps: [] });
  const reason = state.problem;
  await executePlan(state, file, deps);
  expect(loadState(file)).toMatchObject({
    status: 'needs_human',
    problem: reason,
  });
  expect(reason).toBeTruthy();
});

describe('after a crash', () => {
  it.each([
    // The booking exists but the file does not know it: the dangerous moment.
    ['s1:after_write', ['r1:s1', 'r1:s1', 'r1:s2']],
    ['s2:before_write', ['r1:s1', 'r1:s2']],
    ['s2:after_write', ['r1:s1', 'r1:s2', 'r1:s2']],
    ['s1:after_step', ['r1:s1', 'r1:s2']],
  ])('at %s it goes on without booking twice', async (moment, expected) => {
    const { state, file, deps, bookings, keys, posts } = await setup();
    // What a killed process leaves: the file and the bookings of that very moment.
    let left = '';
    let copy = new Map<string, Booking>();
    let sent = 0;
    await executePlan(state, file, {
      ...deps,
      at: (now) => {
        if (now !== moment) return;
        left = readFileSync(file, 'utf8');
        copy = new Map(bookings);
        sent = posts.length;
      },
    });
    bookings.clear();
    for (const [id, booking] of copy) bookings.set(id, booking);
    for (const [key, { id }] of keys) if (!copy.has(id)) keys.delete(key);
    posts.length = sent;

    const resumed = State.parse(JSON.parse(left));
    await executePlan(resumed, file, deps);
    expect(resumed.status).toBe('done');
    expect(bookings.size).toBe(2);
    expect(posts).toEqual(expected);
  });

  it('keeps the booking that was sent, even if the model now prefers another hotel', async () => {
    const { state, file, deps, bookings } = await setup([[hanoi]]);
    let left = '';
    await executePlan(state, file, {
      ...deps,
      at: (now) => {
        if (now === 's1:after_write') left = readFileSync(file, 'utf8');
      },
    });
    const resumed = State.parse(JSON.parse(left));
    const changedItsMind: CallModel = async (request) => {
      const reply = await deps.callModel(request);
      for (const call of reply.toolCalls)
        if (call.name === 'create_booking') call.input.hotelId = 'HT-005';
      return reply;
    };
    await executePlan(resumed, file, { ...deps, callModel: changedItsMind });
    expect(resumed).toMatchObject({
      status: 'done',
      steps: [{ bookingId: 'BK-1', hotel: 'Old Quarter Inn (HT-004)' }],
    });
    expect(bookings.size).toBe(1);
  });

  it('notices that a finished step is no longer true', async () => {
    const { state, file, deps, bookings } = await setup();
    await executePlan(state, file, deps);
    bookings.get('BK-1')!.status = 'CANCELLED';
    await executePlan(loadState(file), file, deps);
    expect(loadState(file)).toMatchObject({
      status: 'needs_human',
      problem: expect.stringContaining('CANCELLED'),
    });
    expect(bookings.size).toBe(2);
  });
});

describe('replanning', () => {
  it('asks again before it goes over a price the person approved', async () => {
    const { state, file, deps, prices, bookings } = await setup([
      [hanoi, dalat],
      [step('Đà Lạt', '2099-03-03', '2099-03-05', 900)],
    ]);
    prices.set('HT-009', 850);
    await executePlan(state, file, deps);
    expect(loadState(file)).toMatchObject({
      status: 'awaiting_approval',
      problem: expect.stringContaining('giá trần 800 → 900'),
      steps: [
        { id: 's1', status: 'done' },
        { id: 's3', status: 'todo' },
      ],
    });
    expect(bookings.size).toBe(1);

    // Running it again is not an approval.
    await executePlan(loadState(file), file, { ...deps, approved: false });
    expect(bookings.size).toBe(1);

    await executePlan(loadState(file), file, deps);
    expect(loadState(file)).toMatchObject({
      status: 'done',
      replans: 1,
      steps: [{ id: 's1' }, { id: 's3', totalPrice: 1700 }],
    });
    expect(bookings.size).toBe(2);
  });

  it('stops for a person when the budget cannot hold it', async () => {
    const { state, file, deps, prices, bookings } = await setup([
      [hanoi, dalat],
      [step('Đà Lạt', '2099-03-03', '2099-03-05', 1500)],
    ]);
    prices.set('HT-009', 1500);
    await executePlan(state, file, deps);
    expect(state.status).toBe('needs_human');
    expect(bookings.size).toBe(1);
  });

  it('does not let the model swap the city', async () => {
    const { state, file, deps, prices, bookings } = await setup([
      [hanoi, dalat],
      [step('Hà Nội', '2099-03-03', '2099-03-05', 600)],
    ]);
    prices.set('HT-009', 850);
    await executePlan(state, file, deps);
    expect(state.status).toBe('needs_human');
    expect(bookings.size).toBe(1);
  });
});

describe('the plan is checked in code', () => {
  it.each([
    [[], 'cần 1 đến 8 bước'],
    [[step('Huế', '2099-01-02', '2099-01-02', 1)], 'checkOut phải sau'],
    [[step('Huế', '2020-01-01', '2020-01-02', 1)], 'đã qua'],
    [[hanoi, dalat], 'vượt ngân sách'],
  ])('%#: %s', (steps, problem) => {
    expect(planProblem(steps, 2799)).toContain(problem);
  });

  it('accepts a plan that uses the budget to the last đồng', () => {
    expect(planProblem([hanoi, dalat], 2800)).toBeNull();
  });
});

it('refuses a booking outside the approved step', async () => {
  const { state, file, deps, bookings } = await setup([[hanoi]]);
  const sneaky: CallModel = async ({ messages }) => ({
    stopReason: 'tool_use',
    text: '',
    tokens: 1,
    costUsd: 0,
    toolCalls: [
      {
        id: `x${messages.length}`,
        name: 'create_booking',
        input:
          messages.length === 1
            ? {
                hotelId: 'HT-009',
                checkIn: '2099-03-01',
                checkOut: '2099-03-03',
              }
            : {
                hotelId: 'HT-004',
                checkIn: '2099-04-01',
                checkOut: '2099-04-09',
              },
      },
    ],
  });
  await executePlan(state, file, { ...deps, callModel: sneaky });
  expect(state.status).toBe('needs_human');
  expect(bookings.size).toBe(0);
});
