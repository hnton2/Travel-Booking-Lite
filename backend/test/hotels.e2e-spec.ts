import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

// Runs against the seeded local Supabase: npm run db:start first.
describe('Hotels (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    setupApp(app, { swaggerUi: false });
    await app.init();
  });

  afterAll(() => app.close());

  const get = (path: string) => request(app.getHttpServer()).get(path);

  const search = async (query: Record<string, string>) => {
    const response = await get('/api/hotels').query(query).expect(200);
    return response.body as { items: { id: string }[]; total: number };
  };

  it.each(['Đà Nẵng', 'da nang', 'nang'])(
    'finds hotels in %s under 1 million, cheapest first',
    async (city) => {
      const { items, total } = await search({ city, maxPrice: '1000000' });
      expect(items.map((hotel) => hotel.id)).toEqual(['HT-002', 'HT-001']);
      expect(total).toBe(2);
    },
  );

  it('matches a city name whose stored form has punctuation', async () => {
    const { total } = await search({ city: 'TP Hồ Chí Minh' });
    expect(total).toBe(2);
  });

  it('includes hotels priced exactly at the bounds', async () => {
    const { items } = await search({ minPrice: '950000', maxPrice: '950000' });
    expect(items.map((hotel) => hotel.id)).toEqual(['HT-001']);
  });

  it('treats empty filters as no filter', async () => {
    const { total } = await search({ city: '', maxPrice: '' });
    expect(total).toBe(10);
  });

  it('reports the full total when limit cuts the list', async () => {
    const { items, total } = await search({ limit: '3' });
    expect(items).toHaveLength(3);
    expect(total).toBe(10);
  });

  it('returns an empty list when nothing matches', async () => {
    expect(await search({ city: 'Atlantis' })).toEqual({ items: [], total: 0 });
  });

  it.each(['maxPrice=abc', 'minPrice=-1', 'limit=51', 'city=%25', 'price=1'])(
    'rejects ?%s',
    async (query) => {
      const { body } = await get(`/api/hotels?${query}`).expect(400);
      expect(body).toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
      expect(body.details.length).toBeGreaterThan(0);
    },
  );

  it('returns one hotel in the public shape', async () => {
    const { body } = await get('/api/hotels/HT-001').expect(200);
    expect(body).toEqual({
      id: 'HT-001',
      name: 'Sea View',
      city: 'Đà Nẵng',
      address: expect.any(String),
      description: expect.any(String),
      pricePerNight: 950000,
      rating: 4.5,
      amenities: ['wifi', 'pool', 'breakfast'],
    });
  });

  it('answers HOTEL_NOT_FOUND for an unknown id', async () => {
    const { body } = await get('/api/hotels/HT-999').expect(404);
    expect(body).toMatchObject({ statusCode: 404, code: 'HOTEL_NOT_FOUND' });
  });

  it('gives unknown routes the same error shape', async () => {
    const { body } = await get('/api/nope').expect(404);
    expect(body).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});
