import { randomUUID } from 'node:crypto';
import { type APIRequestContext, expect, test } from '@playwright/test';

// Thông tin đặt phòng hợp lệ, dùng chung cho các test. Tên và email là dữ liệu giả.
// Dùng năm 2099 để ngày nhận phòng không bao giờ thành ngày trong quá khứ.
const VALID_BOOKING = {
  hotelId: 'HT-001',
  checkIn: '2099-02-27',
  checkOut: '2099-03-02',
  guestName: 'Khách Thử Nghiệm',
  guestEmail: 'khach.thu@example.com',
};

/** Gửi yêu cầu đặt phòng. Mỗi lần đặt cần một mã Idempotency-Key mới để chống đặt trùng. */
function createBooking(request: APIRequestContext, data: object, key: string = randomUUID()) {
  return request.post('/api/bookings', { data, headers: { 'Idempotency-Key': key } });
}

/** Tạo thông tin đặt phòng có email riêng, để đếm booking mà không lẫn với test khác. */
function bookingWithOwnEmail() {
  return { ...VALID_BOOKING, guestEmail: `khach.${randomUUID()}@example.com` };
}

/** Đếm booking theo email, hỏi thẳng database test vì API không có chức năng này. */
async function countBookings(request: APIRequestContext, guestEmail: string) {
  const response = await request.get('http://127.0.0.1:3202/rest/v1/bookings', {
    params: { select: 'id', guest_email: `eq.${guestEmail}` },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).length;
}

/** Đặt phòng với thông tin sai: phải bị từ chối, và không có booking nào được tạo. */
async function expectRejected(
  request: APIRequestContext,
  wrong: object,
  expected: { status: number; code: string; field?: string },
) {
  const key = randomUUID();
  const response = await createBooking(request, { ...VALID_BOOKING, ...wrong }, key);
  expect(response.status()).toBe(expected.status);
  const body = await response.json();
  expect(body.code).toBe(expected.code);
  // Lỗi phải nói rõ sai ở trường nào
  if (expected.field) expect(body.details.join()).toContain(expected.field);

  // Dùng lại đúng mã đó với thông tin đúng. Nếu lần sai đã lỡ tạo booking,
  // mã này đã bị dùng và API sẽ trả 422 thay vì 201.
  const retry = await createBooking(request, VALID_BOOKING, key);
  expect(retry.status()).toBe(201);
}

test('Tạo booking hợp lệ và kiểm tra response schema', async ({ request }) => {
  const response = await createBooking(request, VALID_BOOKING);

  // 201 = đã tạo mới
  expect(response.status()).toBe(201);
  expect(await response.json()).toEqual({
    id: expect.stringMatching(/^BK-\d{4,}$/), // mã do server sinh, chỉ kiểm tra dạng
    status: 'CONFIRMED',
    hotel: { id: 'HT-001', name: 'Sea View', city: 'Đà Nẵng' },
    checkIn: '2099-02-27',
    checkOut: '2099-03-02',
    nights: 3, // 27/2 -> 2/3, tháng 2/2099 có 28 ngày
    pricePerNight: 950_000,
    totalPrice: 2_850_000, // 950.000 x 3 đêm, server tự tính
    guestName: 'Khách Thử Nghiệm',
    guestEmail: 'khach.thu@example.com',
    createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    cancelledAt: null,
  });
});

test.describe('Tạo booking không hợp lệ và kiểm tra lỗi', () => {
  test('ngày trả phòng trùng ngày nhận phòng', async ({ request }) => {
    await expectRejected(
      request,
      { checkOut: VALID_BOOKING.checkIn },
      { status: 400, code: 'INVALID_STAY_DATES', field: 'checkOut' },
    );
  });

  test('ngày nhận phòng trong quá khứ', async ({ request }) => {
    await expectRejected(
      request,
      { checkIn: '2020-01-01', checkOut: '2020-01-03' },
      { status: 400, code: 'INVALID_STAY_DATES', field: 'checkIn' },
    );
  });

  test('email sai định dạng', async ({ request }) => {
    await expectRejected(
      request,
      { guestEmail: 'khong-phai-email' },
      { status: 400, code: 'VALIDATION_ERROR', field: 'guestEmail' },
    );
  });

  test('tên khách chỉ có khoảng trắng', async ({ request }) => {
    await expectRejected(
      request,
      { guestName: '   ' },
      { status: 400, code: 'VALIDATION_ERROR', field: 'guestName' },
    );
  });

  test('khách sạn không tồn tại', async ({ request }) => {
    await expectRejected(request, { hotelId: 'HT-999' }, { status: 404, code: 'HOTEL_NOT_FOUND' });
  });

  test('thiếu Idempotency-Key', async ({ request }) => {
    const booking = bookingWithOwnEmail();
    const response = await request.post('/api/bookings', { data: booking });

    expect(response.status()).toBe(400);
    expect((await response.json()).code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    expect(await countBookings(request, booking.guestEmail)).toBe(0);
  });
});

test('Gửi lại cùng Idempotency-Key không tạo booking thứ hai', async ({ request }) => {
  // Giống khách bấm nút đặt phòng hai lần, hoặc mạng chậm nên gửi lại
  const key = randomUUID();
  const first = await createBooking(request, VALID_BOOKING, key);
  const second = await createBooking(request, VALID_BOOKING, key);

  expect(first.status()).toBe(201);
  expect(second.status()).toBe(201);
  // Lần hai phải nhận lại đúng booking cũ, cùng mã BK-...
  expect(await second.json()).toEqual(await first.json());
});

test('Gửi 5 yêu cầu cùng lúc với cùng Idempotency-Key chỉ tạo một booking', async ({ request }) => {
  const key = randomUUID();
  const booking = bookingWithOwnEmail();
  // Promise.all: gửi cả 5 yêu cầu ngay, không chờ yêu cầu trước xong
  const responses = await Promise.all(
    Array.from({ length: 5 }, () => createBooking(request, booking, key)),
  );

  expect(responses.map((response) => response.status())).toEqual([201, 201, 201, 201, 201]);
  // Cả 5 phải nhận về cùng một mã BK-...
  const ids = await Promise.all(responses.map(async (response) => (await response.json()).id));
  expect(new Set(ids).size).toBe(1);
  expect(await countBookings(request, booking.guestEmail)).toBe(1);
});

test('Dùng lại Idempotency-Key với nội dung khác thì bị từ chối', async ({ request }) => {
  const key = randomUUID();
  const booking = bookingWithOwnEmail();
  const first = await createBooking(request, booking, key);
  const second = await createBooking(request, { ...booking, checkOut: '2099-03-05' }, key);

  expect(first.status()).toBe(201);
  expect(second.status()).toBe(422);
  expect((await second.json()).code).toBe('IDEMPOTENCY_KEY_REUSED');
  // Vẫn chỉ có một booking, và booking đầu không bị sửa
  expect(await countBookings(request, booking.guestEmail)).toBe(1);
  const created = await first.json();
  const current = await request.get(`/api/bookings/${created.id}`);
  expect(await current.json()).toEqual(created);
});

test('Create → retrieve → cancel → kiểm tra trạng thái cuối', async ({ request }) => {
  // 1. Create: đặt phòng
  const createResponse = await createBooking(request, VALID_BOOKING);
  expect(createResponse.status()).toBe(201);
  const created = await createResponse.json();
  expect(created.status).toBe('CONFIRMED');

  // 2. Retrieve: xem lại, phải giống hệt lúc đặt
  const retrieved = await request.get(`/api/bookings/${created.id}`);
  expect(retrieved.status()).toBe(200);
  expect(await retrieved.json()).toEqual(created);

  // 3. Cancel: hủy
  const cancelled = await request.post(`/api/bookings/${created.id}/cancel`);
  expect(cancelled.status()).toBe(200);

  // 4. Trạng thái cuối: hỏi lại API, chỉ status và cancelledAt được đổi
  const final = await request.get(`/api/bookings/${created.id}`);
  expect(await final.json()).toEqual({
    ...created,
    status: 'CANCELLED',
    cancelledAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
  });

  // 5. Hủy lần hai phải bị từ chối. 409 = xung đột với trạng thái hiện tại
  const again = await request.post(`/api/bookings/${created.id}/cancel`);
  expect(again.status()).toBe(409);
  expect((await again.json()).code).toBe('BOOKING_ALREADY_CANCELLED');
});
