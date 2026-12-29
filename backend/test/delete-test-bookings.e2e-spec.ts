import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp } from './create-test-app.js';
import { deleteTestBookings } from './delete-test-bookings.js';

describe('deleteTestBookings', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('refuses the email of a seed booking and leaves the booking alone', async () => {
    await expect(deleteTestBookings(app, 'an@example.com')).rejects.toThrow(
      'Refusing to delete bookings of "an@example.com"',
    );
    await request(app.getHttpServer()).get('/api/bookings/BK-101').expect(200);
  });

  it.each(['', '%', 'e2e-@example.com'])('refuses %j', async (email) => {
    await expect(deleteTestBookings(app, email)).rejects.toThrow('Refusing');
  });
});
