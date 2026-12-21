import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/setup-app.js';

/** The real app, talking to the seeded local Supabase. */
export async function createTestApp(): Promise<INestApplication<App>> {
  // Tests write and delete rows, so never let them reach a hosted project.
  const { hostname } = new URL(process.env.SUPABASE_URL ?? '');
  if (!['127.0.0.1', 'localhost'].includes(hostname)) {
    throw new Error(`E2E tests only run on local Supabase, not ${hostname}`);
  }

  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication<INestApplication<App>>();
  setupApp(app, { swaggerUi: false });
  await app.init();
  return app;
}
