import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { PrismaService } from './services/prisma/prisma.service';
import genHash from './utils/gen-hash';
import { fastifyCookie } from '@fastify/cookie';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import fastifyMultipart from '@fastify/multipart';
import fastifyHelmet from '@fastify/helmet';

async function bootstrap() {
  await mkdir(join(process.cwd(), 'minecraft'), {
    recursive: true,
  });
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );
  app.enableCors({
    origin: process.env.FRONTEND_URL,
  });

  const prisma = app.get(PrismaService);

  const [usersCount, serverConfigCount] = await Promise.all([
    prisma.user.count(),
    prisma.serverConfig.count(),
  ]);

  if (serverConfigCount === 0) {
    await prisma.serverConfig.create({
      data: {
        serverIp: '127.0.0.1',
        startScript: '',
      },
    });
  }

  if (usersCount === 0) {
    const password = await genHash('12344321', 12);
    await prisma.user.create({
      data: {
        username: 'bahador',
        email: 'bahadorbaniahmad742@gmail.com',
        password,
        isAdmin: true,
      },
    });
    console.log('Created admin with default values.');
  }

  await app.register(fastifyCookie);
  await app.register(fastifyMultipart);
  await app.register(fastifyHelmet);

  app.setGlobalPrefix('/api');

  await app.listen(process.env.PORT ?? 5834);
}
bootstrap();
