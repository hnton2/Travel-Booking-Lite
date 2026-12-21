import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { SUPABASE, type Supabase } from '../src/supabase/supabase.module.js';
import { createTestApp } from './create-test-app.js';

const GUEST_EMAIL = `e2e-${randomUUID()}@example.com`;

const stay = {
  hotelId: 'HT-001',
  checkIn: '2099-02-27',
  checkOut: '2099-03-02',
  guestName: 'Khách Test',
  guestEmail: GUEST_EMAIL,
};

describe('Bookings (e2e)', () => {
  let app: INestApplication<App>;
  let supabase: Supabase;

  beforeAll(async () => {
    app = await createTestApp();
    supabase = app.get<Supabase>(SUPABASE);
  });

  afterAll(async () => {
    await supabase
      .from('bookings')
      .delete()
      .eq('guest_email', GUEST_EMAIL)
      .throwOnError();
    await app.close();
  });

  const get = (id: string) =>
    request(app.getHttpServer()).get(`/api/bookings/${id}`);
  const cancel = (id: string) =>
    request(app.getHttpServer()).post(`/api/bookings/${id}/cancel`);
  const create = (body: object, key: string = randomUUID()) =>
    request(app.getHttpServer())
      .post('/api/bookings')
      .set('Idempotency-Key', key)
      .send(body);
  const countByKey = async (key: string) => {
    const { count } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('idempotency_key', key)
      .throwOnError();
    return count;
  };

  it('creates a booking priced by the server, then returns it by id', async () => {
    const { body } = await create(stay).expect(201);
    expect(body).toEqual({
      id: expect.stringMatching(/^BK-\d{4,}$/),
      status: 'CONFIRMED',
      hotel: { id: 'HT-001', name: 'Sea View', city: 'Đà Nẵng' },
      checkIn: '2099-02-27',
      checkOut: '2099-03-02',
      nights: 3,
      pricePerNight: 950000,
      totalPrice: 2850000,
      guestName: 'Khách Test',
      guestEmail: GUEST_EMAIL,
      createdAt: expect.any(String),
      cancelledAt: null,
    });
    const found = await get(body.id).expect(200);
    expect(found.body).toEqual(body);
  });

  it('returns the first booking when the same request is retried', async () => {
    const key = randomUUID();
    const first = await create(stay, key).expect(201);
    const retry = await create(stay, key).expect(201);
    expect(retry.body).toEqual(first.body);
    expect(await countByKey(key)).toBe(1);
  });

  it('creates one booking when retries arrive at the same time', async () => {
    const key = randomUUID();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => create(stay, key).expect(201)),
    );
    expect(new Set(responses.map(({ body }) => body.id)).size).toBe(1);
    expect(await countByKey(key)).toBe(1);
  });

  it('rejects a key reused for a different booking', async () => {
    const key = randomUUID();
    await create(stay, key).expect(201);
    const { body } = await create({ ...stay, hotelId: 'HT-002' }, key).expect(
      422,
    );
    expect(body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('requires an Idempotency-Key', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/bookings')
      .send(stay)
      .expect(400);
    expect(body.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  it.each([
    ['check-out on the check-in day', { checkOut: stay.checkIn }],
    ['check-in in the past', { checkIn: '2020-01-01' }],
  ])('rejects %s', async (_, change) => {
    const { body } = await create({ ...stay, ...change }).expect(400);
    expect(body.code).toBe('INVALID_STAY_DATES');
    expect(body.details).toHaveLength(1);
  });

  it.each([
    ['a date that does not exist', { checkIn: '2099-02-30' }],
    ['a date with a time', { checkIn: '2099-02-27T10:00:00Z' }],
    ['a bad email', { guestEmail: 'nope' }],
    ['a blank name', { guestName: '  ' }],
    ['a price sent by the client', { totalPrice: 1 }],
  ])('rejects %s', async (_, change) => {
    const { body } = await create({ ...stay, ...change }).expect(400);
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an unknown hotel', async () => {
    const { body } = await create({ ...stay, hotelId: 'HT-999' }).expect(404);
    expect(body.code).toBe('HOTEL_NOT_FOUND');
  });

  it('cancels once, then answers BOOKING_ALREADY_CANCELLED', async () => {
    const { body: booking } = await create(stay).expect(201);

    const { body: cancelled } = await cancel(booking.id).expect(200);
    expect(cancelled).toEqual({
      ...booking,
      status: 'CANCELLED',
      cancelledAt: expect.any(String),
    });

    const again = await cancel(booking.id).expect(409);
    expect(again.body.code).toBe('BOOKING_ALREADY_CANCELLED');
    const found = await get(booking.id).expect(200);
    expect(found.body).toEqual(cancelled);
  });

  it('lets only one of two simultaneous cancels succeed', async () => {
    const { body } = await create(stay).expect(201);
    const responses = await Promise.all([cancel(body.id), cancel(body.id)]);
    expect(new Set(responses.map(({ status }) => status))).toEqual(
      new Set([200, 409]),
    );
  });

  it('answers BOOKING_NOT_FOUND for an unknown id', async () => {
    const found = await get('BK-999').expect(404);
    expect(found.body.code).toBe('BOOKING_NOT_FOUND');
    const cancelled = await cancel('BK-999').expect(404);
    expect(cancelled.body.code).toBe('BOOKING_NOT_FOUND');
  });
});
