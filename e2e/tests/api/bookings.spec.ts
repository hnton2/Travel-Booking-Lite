import { randomUUID } from 'node:crypto';
import { expect, test } from '../support/api.ts';
import { bookingInput, daysFromToday, HOTELS } from '../support/data.ts';

test.describe('POST /api/bookings', () => {
  test('prices the stay on the server and can be read back', { tag: '@smoke' }, async ({ api }) => {
    const input = bookingInput({ checkOut: daysFromToday(33) });
    const { status, body } = await api.createBooking(input);
    expect(status).toBe(201);
    const { id: hotelId, name, city } = HOTELS.seaView;
    expect(body).toEqual({
      id: expect.stringMatching(/^BK-\d{4,}$/),
      status: 'CONFIRMED',
      hotel: { id: hotelId, name, city },
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights: 3,
      pricePerNight: 950_000,
      totalPrice: 2_850_000,
      guestName: input.guestName,
      guestEmail: input.guestEmail,
      createdAt: expect.any(String),
      cancelledAt: null,
    });
    expect(await api.getBooking(body.id)).toEqual({ status: 200, body });
  });

  test('trims the name, and trims and lowercases the email', async ({ api }) => {
    const { guestEmail, ...rest } = bookingInput();
    const { body } = await api.createBooking({
      ...rest,
      guestName: '  Nguyễn Văn An ',
      guestEmail: ` ${guestEmail.toUpperCase()} `,
    });
    expect(body).toMatchObject({ guestName: 'Nguyễn Văn An', guestEmail });
  });

  test('accepts a check-in today', async ({ api }) => {
    const { status } = await api.createBooking(
      bookingInput({ checkIn: daysFromToday(0), checkOut: daysFromToday(1) }),
    );
    expect(status).toBe(201);
  });

  for (const [name, checkIn, checkOut, problems] of [
    ['check-in yesterday', -1, 1, ['checkIn']],
    ['check-out on the check-in day', 5, 5, ['checkOut']],
    ['check-out before check-in', 5, 4, ['checkOut']],
    ['both dates wrong', -1, -2, ['checkIn', 'checkOut']],
  ] as const) {
    test(`rejects ${name}`, async ({ api }) => {
      const { status, body } = await api.createBooking(
        bookingInput({ checkIn: daysFromToday(checkIn), checkOut: daysFromToday(checkOut) }),
      );
      expect(status).toBe(400);
      expect(body.code).toBe('INVALID_STAY_DATES');
      expect(body.details.map((line: string) => line.split(' ')[0])).toEqual(problems);
    });
  }

  for (const [field, value] of [
    ['checkIn', '2099-02-30'],
    ['checkOut', '2099-03-01T10:00:00Z'],
    ['guestName', '   '],
    ['guestName', 'x'.repeat(101)],
    ['guestEmail', 'not-an-email'],
    ['hotelId', ''],
    // Fields the client must not be able to set.
    ['totalPrice', 1],
    ['pricePerNight', 1],
    ['status', 'CANCELLED'],
  ] as const) {
    test(`rejects ${field}=${JSON.stringify(value).slice(0, 30)}`, async ({ api }) => {
      const { status, body } = await api.createBooking({ ...bookingInput(), [field]: value });
      expect(status).toBe(400);
      expect(body.code).toBe('VALIDATION_ERROR');
      expect(body.details.join()).toContain(field);
    });
  }

  test('rejects an unknown hotel', async ({ api }) => {
    const { status, body } = await api.createBooking(bookingInput({ hotelId: 'HT-999' }));
    expect(status).toBe(404);
    expect(body.code).toBe('HOTEL_NOT_FOUND');
  });
});

test.describe('Idempotency-Key', () => {
  test('is required', async ({ api }) => {
    const { status, body } = await api.createBooking(bookingInput(), null);
    expect(status).toBe(400);
    expect(body.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  test('10 simultaneous retries give one booking', { tag: '@smoke' }, async ({ api }) => {
    const input = bookingInput();
    const key = randomUUID();
    const replies = await Promise.all(Array.from({ length: 10 }, () => api.createBooking(input, key)));
    expect(replies.map(({ status }) => status)).toEqual(Array(10).fill(201));
    expect(new Set(replies.map(({ body }) => body.id)).size).toBe(1);
  });

  test('different keys give different bookings', async ({ api }) => {
    const input = bookingInput();
    const first = await api.createBooking(input);
    const second = await api.createBooking(input);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
  });

  for (const [field, value] of Object.entries({
    hotelId: HOTELS.hanRiver.id,
    checkIn: daysFromToday(29),
    checkOut: daysFromToday(40),
    guestName: 'Người Khác',
    guestEmail: 'someone-else@example.com',
  })) {
    test(`rejects a reused key when ${field} changed`, async ({ api }) => {
      const input = bookingInput();
      const key = randomUUID();
      await api.createBooking(input, key);
      const { status, body } = await api.createBooking({ ...input, [field]: value }, key);
      expect(status).toBe(422);
      expect(body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    });
  }

  test('a retry after cancelling returns the cancelled booking, not a new one', async ({ api }) => {
    const input = bookingInput();
    const key = randomUUID();
    const { body: created } = await api.createBooking(input, key);
    const { body: cancelled } = await api.cancelBooking(created.id);
    expect(await api.createBooking(input, key)).toEqual({ status: 201, body: cancelled });
  });
});

test.describe('POST /api/bookings/:id/cancel', () => {
  test('changes only the status and cancelledAt', { tag: '@smoke' }, async ({ api }) => {
    const { body: created } = await api.createBooking(bookingInput());
    const { status, body } = await api.cancelBooking(created.id);
    expect(status).toBe(200);
    expect(body).toEqual({ ...created, status: 'CANCELLED', cancelledAt: expect.any(String) });
    expect((await api.getBooking(created.id)).body).toEqual(body);
  });

  test('5 simultaneous cancels: one wins, the rest get 409', async ({ api }) => {
    const { body: created } = await api.createBooking(bookingInput());
    const replies = await Promise.all(Array.from({ length: 5 }, () => api.cancelBooking(created.id)));
    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409, 409]);
    const refused = replies.filter(({ status }) => status === 409);
    expect(refused.every(({ body }) => body.code === 'BOOKING_ALREADY_CANCELLED')).toBe(true);
  });

  test('answers BOOKING_NOT_FOUND for an unknown id', async ({ api }) => {
    for (const { status, body } of [await api.cancelBooking('BK-999'), await api.getBooking('BK-999')]) {
      expect(status).toBe(404);
      expect(body.code).toBe('BOOKING_NOT_FOUND');
    }
  });
});
