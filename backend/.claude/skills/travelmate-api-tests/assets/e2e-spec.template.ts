// Template for a new test/<resource>.e2e-spec.ts. Copy it, then delete what the resource does not need.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { SUPABASE, type Supabase } from '../src/supabase/supabase.module.js';
import { createTestApp } from './create-test-app.js';

// Only for resources that create bookings: every booking this file makes uses this email.
const GUEST_EMAIL = `e2e-${randomUUID()}@example.com`;

describe('<Resource> (e2e)', () => {
  let app: INestApplication<App>;
  let supabase: Supabase;

  beforeAll(async () => {
    app = await createTestApp(); // refuses anything but local Supabase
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

  const http = () => request(app.getHttpServer());

  // One `it` per case from step 2. Name it after the contract rule it checks.
  it('<contract rule>', async () => {
    const { body } = await http().get('/api/<path>').expect(200);
    expect(body).toEqual({/* the full shape from docs/api-contract.md */});
  });

  it('answers <ERROR_CODE> when <condition>', async () => {
    const { body } = await http().get('/api/<path>').expect(404);
    expect(body).toMatchObject({ statusCode: 404, code: '<ERROR_CODE>' });
  });
});
