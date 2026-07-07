import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { fastifyCookie } from '@fastify/cookie';
import fastifyMultipart from '@fastify/multipart';
import fastifyHelmet from '@fastify/helmet';
import { AppInitializerService } from './services/app-initializer/app-initializer.service';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
    { logger: ['error', 'verbose', 'warn', 'fatal'] },
  );

  await app.register(fastifyCookie);
  await app.register(fastifyMultipart);
  await app.register(fastifyHelmet);

  app.enableCors({
    origin: process.env.FRONTEND_URL,
  });
  app.setGlobalPrefix('/api');

  const initializer = app.get(AppInitializerService);
  await initializer.initialize();

  await app.listen(process.env.PORT ?? 5834);
}
bootstrap();
