import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'yaml';
import swaggerUi from 'swagger-ui-express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix('api/v1');
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  try {
    const specPath = join(process.cwd(), 'openapi.yaml');
    const spec = parse(readFileSync(specPath, 'utf8'));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
  } catch (error) {
    console.warn('openapi.yaml introuvable : Swagger UI desactive.', (error as Error).message);
  }

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  console.log(`API  : http://localhost:${port}/api/v1`);
  console.log(`Docs : http://localhost:${port}/docs`);
}

bootstrap();
