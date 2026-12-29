import { expect, test } from '@playwright/test';

// Kết quả mong đợi lấy từ backend/docs/api-contract.md, không lấy từ code.

test('Tìm khách sạn với filter hợp lệ', async ({ request }) => {
  // 1. Gửi yêu cầu: khách sạn ở Đà Nẵng, giá tối đa 1.000.000 VND
  const response = await request.get('/api/hotels', {
    params: { city: 'da nang', maxPrice: 1_000_000 },
  });

  // 2. API phải báo thành công
  expect(response.status()).toBe(200);

  // 3. Phải có đúng 2 khách sạn, giá thấp xếp trước
  const body = await response.json();
  expect(body.total).toBe(2);
  expect(body.items).toEqual([
    expect.objectContaining({ id: 'HT-002', name: 'Han River', pricePerNight: 780_000 }),
    expect.objectContaining({ id: 'HT-001', name: 'Sea View', pricePerNight: 950_000 }),
  ]);
});

test('Tìm khách sạn với filter không hợp lệ', async ({ request }) => {
  // Giá không thể là số âm
  const response = await request.get('/api/hotels', { params: { minPrice: -1 } });

  // 400 = người gửi đưa dữ liệu sai
  expect(response.status()).toBe(400);
  const body = await response.json();
  expect(body.code).toBe('VALIDATION_ERROR');
  // Lỗi phải nói rõ sai ở trường nào
  expect(body.details.join()).toContain('minPrice');
});

test('Tìm khách sạn không có kết quả', async ({ request }) => {
  const response = await request.get('/api/hotels', { params: { city: 'Atlantis' } });

  // Không tìm thấy vẫn là thành công (200), chỉ là danh sách rỗng
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ items: [], total: 0 });
});

test('Xem chi tiết khách sạn với ID hợp lệ', async ({ request }) => {
  const response = await request.get('/api/hotels/HT-001');

  expect(response.status()).toBe(200);
  // toEqual: phải khớp toàn bộ, không thiếu và không thừa trường nào
  expect(await response.json()).toEqual({
    id: 'HT-001',
    name: 'Sea View',
    city: 'Đà Nẵng',
    address: '12 Võ Nguyên Giáp, Sơn Trà',
    description: 'Khách sạn sát biển Mỹ Khê, phòng có ban công nhìn ra biển.',
    pricePerNight: 950_000,
    rating: 4.5,
    amenities: ['wifi', 'pool', 'breakfast'],
  });
});

test('Xem chi tiết khách sạn với ID không tồn tại', async ({ request }) => {
  const response = await request.get('/api/hotels/HT-999');

  // 404 = không tìm thấy
  expect(response.status()).toBe(404);
  expect((await response.json()).code).toBe('HOTEL_NOT_FOUND');
});
