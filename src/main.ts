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
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { cleanupOpenApiDoc, createZodValidationPipe } from 'nestjs-zod';
import { BadRequestException } from '@nestjs/common';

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
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  });

  const ZodValidationPipe = createZodValidationPipe({
    createValidationException: (error: any) => {
      throw new BadRequestException({
        statusCode: 400,
        message: error.issues[0].message,
      });
    },
  });
  app.useGlobalPipes(new ZodValidationPipe());
  app.setGlobalPrefix('/api');

  const initializer = app.get(AppInitializerService);
  await initializer.initialize();

  const config = new DocumentBuilder()
    .setTitle('MC-Panel API')
    .setDescription('The MC-Panel API description')
    .setVersion('1.0')
    .addTag('mcpanel')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, cleanupOpenApiDoc(document));
  await app.listen(process.env.PORT ?? 5834);
}
bootstrap();
