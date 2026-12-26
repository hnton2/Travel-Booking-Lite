import { expect, test } from '../support/api.ts';
import { HOTELS } from '../support/data.ts';

const ids = (body: { items: { id: string }[] }) => body.items.map((hotel) => hotel.id);

test.describe('GET /api/hotels', () => {
  for (const city of ['Đà Nẵng', 'da nang', 'ĐÀ NẴNG', ' nang ']) {
    test(`finds "${city}" with or without accents, cheapest first`, { tag: '@smoke' }, async ({ api }) => {
      const { status, body } = await api.searchHotels({ city });
      expect(status).toBe(200);
      expect(ids(body)).toEqual(['HT-002', 'HT-001', 'HT-003']);
    });
  }

  for (const [name, query, expected] of [
    ['both bounds equal to the price', { minPrice: 950_000, maxPrice: 950_000 }, ['HT-001']],
    ['maxPrice 1 VND below the price', { city: 'da nang', maxPrice: 949_999 }, ['HT-002']],
    ['minPrice 1 VND above the price', { city: 'da nang', minPrice: 950_001 }, ['HT-003']],
    ['minPrice above maxPrice', { minPrice: 2, maxPrice: 1 }, []],
  ] as const) {
    test(`price filter: ${name}`, async ({ api }) => {
      const { body } = await api.searchHotels(query);
      expect(ids(body)).toEqual(expected);
      expect(body.total).toBe(expected.length);
    });
  }

  test('limit cuts the list but not the total', async ({ api }) => {
    const { body } = await api.searchHotels({ limit: 1 });
    expect(ids(body)).toEqual(['HT-007']);
    expect(body.total).toBe(10);
  });

  for (const [field, value] of [
    ['minPrice', '-1'],
    ['maxPrice', '1.5'],
    ['maxPrice', '1000000001'],
    ['limit', '0'],
    ['limit', '51'],
    ['city', '%_'],
    ['price', '1'],
  ] as const) {
    test(`rejects ${field}=${value} and names the field`, async ({ api }) => {
      const { status, body } = await api.searchHotels({ [field]: value });
      expect(status).toBe(400);
      expect(body.code).toBe('VALIDATION_ERROR');
      expect(body.details.join()).toContain(field);
    });
  }
});

test.describe('GET /api/hotels/:id', () => {
  test('returns the hotel', async ({ api }) => {
    const { status, body } = await api.getHotel(HOTELS.seaView.id);
    expect(status).toBe(200);
    expect(body).toMatchObject(HOTELS.seaView);
  });

  test('answers HOTEL_NOT_FOUND for an unknown id', async ({ api }) => {
    const { status, body } = await api.getHotel('HT-999');
    expect(status).toBe(404);
    expect(body.code).toBe('HOTEL_NOT_FOUND');
  });
});
