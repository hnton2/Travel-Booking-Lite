import { httpServerHandler } from 'cloudflare:node';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './setup-app.js';

// Entry point on Cloudflare Workers. Nest boots here, in the global scope, so
// it runs once per isolate and does not use up any request's CPU time.
const app = await NestFactory.create(AppModule);
// Swagger UI reads its assets from node_modules, which a Worker does not have.
setupApp(app, { swaggerUi: false });
await app.init();

export default httpServerHandler(app.getHttpServer());
