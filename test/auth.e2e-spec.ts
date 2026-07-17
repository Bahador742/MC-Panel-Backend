import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module';
import { PrismaService } from 'src/services/prisma/prisma.service';
import genHash from 'src/utils/gen-hash';
import fastifyCookie from '@fastify/cookie';
import { MailerService } from 'src/services/mailer/mailer.service';
import { mockMailerService } from 'src/features/auth/tests/mocks';
import { RedisService } from 'src/services/redis/redis.service';
import {
  accessTokenLabel,
  redisKeys,
  refreshTokenLabel,
  sessionIDLabel,
} from 'src/features/auth/vars';

describe('Auth', () => {
  let app: NestFastifyApplication;
  const user = {
    username: 'e2e-test',
    email: 'e2e-test@gmail.com',
    password: '12344321',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailerService)
      .useValue(mockMailerService)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    await app.register(fastifyCookie);

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  beforeEach(async () => {
    const redis = app.get(RedisService);
    const prisma = app.get(PrismaService);

    await redis.client.flushDb();
    const password = await genHash(user.password, 12);
    await prisma.user.upsert({
      where: {
        email: user.email,
      },
      update: {
        password,
      },
      create: {
        username: user.username,
        email: user.email,
        password,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('sign-in', () => {
    it('Should 400 if user is not found', async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: { username: 'e2e-test2', password: '12344321' },
      });
      expect(result.statusCode).toBe(400);
    });

    it("Should 400 if passwords don't match", async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: { username: user.username, password: '12345678' },
      });
      expect(result.statusCode).toBe(400);
    });

    it('Should set 3 cookies', async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: { username: user.username, password: user.password },
      });

      const cookieNames = result.cookies.map((cookie) => cookie.name);

      expect(result.statusCode).toBe(201);
      expect(result.cookies).toHaveLength(3);
      expect(cookieNames).toContain(accessTokenLabel);
      expect(cookieNames).toContain(refreshTokenLabel);
      expect(cookieNames).toContain(sessionIDLabel);
    });
  });

  describe('sign-out', () => {
    it('status msut be 400 if user is not signed in', async () => {
      const result = await app.inject({
        method: 'GET',
        url: '/auth/sign-out',
      });
      expect(result.statusCode).toBe(400);
    });

    it('Should sign out user and clear cookies', async () => {
      const login = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: {
          username: user.username,
          password: user.password,
        },
      });

      expect(login.statusCode).toBe(201);

      const cookies = login.cookies.map((cookie) => {
        return `${cookie.name}=${cookie.value}`;
      });

      const result = await app.inject({
        method: 'GET',
        url: '/auth/sign-out',
        headers: {
          cookie: cookies.join('; '),
        },
      });

      expect(result.statusCode).toBe(200);

      expect(result.json()).toEqual({
        message: expect.any(String),
      });

      expect(result.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: accessTokenLabel,
            value: '',
          }),
          expect.objectContaining({
            name: refreshTokenLabel,
            value: '',
          }),
          expect.objectContaining({
            name: sessionIDLabel,
            value: '',
          }),
        ]),
      );
    });
  });

  describe('refresh', () => {
    it('status must be 400 if refresh token is missing', async () => {
      const result = await app.inject({
        method: 'GET',
        url: '/auth/refresh',
        headers: {
          cookie: `${sessionIDLabel}=something`,
        },
      });

      expect(result.statusCode).toBe(400);
    });

    it('status must be 400 if session ID is missing', async () => {
      const result = await app.inject({
        method: 'GET',
        url: '/auth/refresh',
        headers: {
          cookie: `${refreshTokenLabel}=something`,
        },
      });

      expect(result.statusCode).toBe(400);
    });

    it('Should reject old refresh token after rotation', async () => {
      const signIn = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: {
          username: user.username,
          password: user.password,
        },
      });

      const cookies = signIn.cookies.map(
        (cookie) => `${cookie.name}=${cookie.value}`,
      );

      const firstRefresh = await app.inject({
        method: 'GET',
        url: '/auth/refresh',
        headers: {
          cookie: cookies.join('; '),
        },
      });

      expect(firstRefresh.statusCode).toBe(200);

      const secondRefresh = await app.inject({
        method: 'GET',
        url: '/auth/refresh',
        headers: {
          cookie: cookies.join('; '),
        },
      });

      expect(secondRefresh.statusCode).toBe(400);
    });

    it('Should refresh tokens successfully', async () => {
      const signIn = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: {
          username: user.username,
          password: user.password,
        },
      });

      expect(signIn.statusCode).toBe(201);

      const signInCookies = signIn.cookies.map(
        (cookie) => `${cookie.name}=${cookie.value}`,
      );

      const result = await app.inject({
        method: 'GET',
        url: '/auth/refresh',
        headers: {
          cookie: signInCookies.join('; '),
        },
      });

      expect(result.statusCode).toBe(200);

      expect(result.json()).toEqual({
        message: expect.any(String),
      });

      const cookieNames = result.cookies.map((cookie) => cookie.name);

      expect(cookieNames).toContain(accessTokenLabel);
      expect(cookieNames).toContain(refreshTokenLabel);

      const accessCookie = result.cookies.find(
        (c) => c.name === accessTokenLabel,
      );

      const refreshCookie = result.cookies.find(
        (c) => c.name === refreshTokenLabel,
      );

      expect(accessCookie?.value).toBeTruthy();
      expect(refreshCookie?.value).toBeTruthy();
    });
  });

  describe('forgot-pass', () => {
    it("Should fail if a user with the given email doesn't exist", async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/forgot-pass',
        body: { email: 'invalidemail@gmail.com' },
      });

      expect(result.statusCode).toBe(400);
    });

    it('Should fail if user has requested a verification code and its still valid', async () => {
      const result1 = await app.inject({
        method: 'POST',
        url: '/auth/forgot-pass',
        body: { email: user.email },
      });

      expect(result1.statusCode).toBe(201);

      const result2 = await app.inject({
        method: 'POST',
        url: '/auth/forgot-pass',
        body: { email: user.email },
      });

      expect(result2.statusCode).toBe(400);
    });
  });

  describe('reset-pass', () => {
    it("Should fail if a user with the given username doesn't exist", async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/reset-pass',
        body: {
          email: user.email,
          username: 'invalidusername',
          code: '123456',
          newPass: '12345678',
        },
      });

      expect(result.statusCode).toBe(400);
    });

    it('Should fail if verification code is expired', async () => {
      const result = await app.inject({
        method: 'POST',
        url: '/auth/reset-pass',
        body: {
          email: user.email,
          username: 'e2e-test',
          code: '123456',
          newPass: '12345678',
        },
      });
      expect(result.statusCode).toBe(400);
    });

    it('Should fail if verification code is not correct', async () => {
      const result1 = await app.inject({
        method: 'POST',
        url: '/auth/forgot-pass',
        body: { email: user.email },
      });

      expect(result1.statusCode).toBe(201);

      const result = await app.inject({
        method: 'POST',
        url: '/auth/reset-pass',
        body: {
          email: 'e2e-test@gmail.com',
          username: 'e2e-test',
          code: '123456',
          newPass: '12345678',
        },
      });

      expect(result.statusCode).toBe(400);
    });

    it('Should reset the password', async () => {
      const redis = app.get(RedisService);
      const result1 = await app.inject({
        method: 'POST',
        url: '/auth/forgot-pass',
        body: { email: user.email},
      });

      expect(result1.statusCode).toBe(201);

      const code = await redis.client.get(
        redisKeys.verificationCode(user.email),
      );

      const result2 = await app.inject({
        method: 'POST',
        url: '/auth/reset-pass',
        body: {
          email: user.email,
          username: user.username,
          code,
          newPass: '12345678',
        },
      });

      expect(result2.statusCode).toBe(201);

      const result3 = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        body: {
          username: user.username,
          password: '12345678',
        },
      });
      
      expect(result3.statusCode).toBe(201);
    });
  });
});
