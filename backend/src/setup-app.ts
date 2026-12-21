import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ErrorFilter } from './common/error.filter.js';
import { createValidationPipe } from './common/validation.pipe.js';
import { loadEnv } from './config/env.js';

/** Everything that must behave the same on Node, on Workers and in tests. */
export function setupApp(
  app: INestApplication,
  options: { swaggerUi: boolean },
): void {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: loadEnv().corsOrigins });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ErrorFilter());

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('TravelMate API').setVersion('0.1').build(),
  );
  // UI at /docs, contract at /docs-json.
  SwaggerModule.setup('docs', app, document, {
    ui: options.swaggerUi,
    raw: ['json'],
  });
}
