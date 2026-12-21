import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './setup-app.js';

// Entry point on Node, for local development. Cloudflare uses worker.ts.
const app = await NestFactory.create(AppModule);
setupApp(app, { swaggerUi: true });
await app.listen(process.env.PORT ?? 3000);
