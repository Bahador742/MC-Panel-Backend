import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth.service';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from 'src/services/redis/redis.service';
import { UsersService } from 'src/features/users/users.service';
import { MailerService } from 'src/services/mailer/mailer.service';
import {
  mockConfigService,
  mockJwtService,
  mockMailerService,
  mockPrismaService,
  mockRedisService,
  mockUsersService,
} from './mocks';
import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { redisKeys, refreshMaxAge } from '../vars';

vi.mock('src/utils/gen-code', () => {
  return {
    default: vi.fn(() => 'random'),
  };
});

vi.mock('src/utils/gen-hash', () => {
  return {
    default: vi.fn(() => 'hashed-value'),
  };
});

describe('authService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        { provide: RedisService, useValue: mockRedisService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: MailerService, useValue: mockMailerService },
      ],
    }).compile();

    service = module.get(AuthService);
    vi.resetAllMocks();
  });

  describe('signRefreshToken', () => {
    it('Should return a refreshToken and a sessionID', async () => {
      const fooJwtConfig = { fooConfig: 'foo-jwtConfig' };
      mockJwtService.signAsync.mockResolvedValue('rfToken');
      mockConfigService.get.mockReturnValue(fooJwtConfig);

      const key = redisKeys.userSession(1);
      const res = await service.signRefreshToken(1);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        { sub: 1, jti: 'random' },
        fooJwtConfig,
      );
      expect(mockRedisService.client.hSet).toHaveBeenCalledWith(
        key,
        'random',
        'rfToken',
      );
      expect(mockRedisService.client.hExpire).toHaveBeenCalledWith(
        key,
        'random',
        refreshMaxAge,
      );

      expect(res).toStrictEqual({
        refreshToken: 'rfToken',
        sessionID: 'random',
      });
    });
  });

  describe('Sign In', () => {
    it("Should throw BadRequestException if user doesn't exist with the given username", async () => {
      mockUsersService.findByUsername.mockResolvedValue(null);

      await expect(service.signIn({} as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("Should throw BadRequestException if passwords don't match", async () => {
      mockUsersService.findByUsername.mockResolvedValue({ password: '1234' });
      await expect(service.signIn({ password: '4321' } as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('Should Sign In', async () => {
      const user = { id: 1, password: '1234' };

      mockUsersService.findByUsername.mockResolvedValue(user);
      (vi.spyOn(bcrypt, 'compare') as any).mockResolvedValue(true);
      const accessSpy = vi
        .spyOn(service, 'signAccessToken')
        .mockResolvedValue('acToken');
      const refreshSpy = vi
        .spyOn(service, 'signRefreshToken')
        .mockResolvedValue({
          refreshToken: 'rfToken',
          sessionID: 'random',
        });

      const res = await service.signIn({ password: user.password } as any);

      expect(accessSpy).toHaveBeenCalledWith(user);
      expect(refreshSpy).toHaveBeenCalledWith(user.id);
      expect(res).toStrictEqual({
        accessToken: 'acToken',
        refreshToken: 'rfToken',
        sessionID: 'random',
      });
    });
  });

  describe('Sign Out', () => {
    it('Should delete the session from redis', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({ sub: 1 });
      mockConfigService.get.mockReturnValue('r');

      await service.signOut({
        sessionID: 'random',
        refreshToken: 'rfToken',
      });
      expect(mockRedisService.client.hDel).toHaveBeenCalledWith(
        redisKeys.userSession(1),
        'random',
      );
    });
  });

  describe('refresh', () => {
    it('Should throw error if the refreshToken is invalid', async () => {
      mockConfigService.get.mockReturnValue('r');

      await expect(
        service.refresh({
          sessionID: 'random',
          refreshToken: 'rfToken',
        }),
      ).rejects.toThrow(Error);
    });

    it('Should throw BadRequestException if the session is expired or invalidated', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({ sub: 1 });
      mockConfigService.get.mockReturnValue('');
      mockRedisService.client.hGet.mockResolvedValue(null);

      await expect(
        service.refresh({
          sessionID: 'random',
          refreshToken: 'rfToken',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Should throw BadRequestException if the session is not equal to refreshToken', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({ sub: 1 });
      mockConfigService.get.mockReturnValue('');
      mockRedisService.client.hGet.mockResolvedValue('meow');

      await expect(
        service.refresh({
          sessionID: 'random',
          refreshToken: 'rfToken',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Should return new tokens', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({ sub: 1 });
      mockConfigService.get.mockReturnValue('');
      mockRedisService.client.hGet.mockResolvedValue('rfToken');
      mockUsersService.findByID.mockResolvedValue({
        id: 1,
      });

      const accessSpy = vi
        .spyOn(service, 'signAccessToken')
        .mockResolvedValue('acToken');
      const refreshSpy = vi
        .spyOn(service, 'signRefreshToken')
        .mockResolvedValue({
          refreshToken: 'rfToken',
          sessionID: 'random',
        });

      const res = await service.refresh({
        sessionID: 'random',
        refreshToken: 'rfToken',
      });

      expect(accessSpy).toHaveBeenCalledWith({ id: 1 });
      expect(refreshSpy).toHaveBeenCalledWith(1, 'random');
      expect(res).toStrictEqual({
        accessToken: 'acToken',
        newRefreshToken: 'rfToken',
      });
    });
  });

  describe('forgot-pass', () => {
    it('Should throw BadRequestException if user does not exist', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      await expect(service.forgotPass({} as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('Should throw a BadRequestException if the previous code is still valid', async () => {
      mockUsersService.findByEmail.mockResolvedValue({ email: 'email' });

      mockRedisService.client.get.mockResolvedValue('code');
      await expect(service.forgotPass('')).rejects.toThrow(BadRequestException);
    });

    it('Should generate and email a code', async () => {
      mockUsersService.findByEmail.mockResolvedValue({ id: 1, email: 'email' });

      mockRedisService.client.get.mockResolvedValue(null);

      const res = await service.forgotPass('email');

      expect(mockMailerService.SendResetPasswordCode).toHaveBeenCalledWith(
        'email',
        'random',
      );
      expect(mockRedisService.client.set).toHaveBeenCalledWith(
        redisKeys.verificationCode('email'),
        'random',
        { expiration: { type: 'EX', value: 900 } },
      );
      expect(res).toStrictEqual({ message: expect.any(String) });
    });
  });

  describe('reset-pass', () => {
    it('Should throw BadRequestException if user does not exist', async () => {
      mockUsersService.findByUsername.mockResolvedValue(null);
      await expect(service.resetPass({} as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('Should throw BadRequestException if the code is expired', async () => {
      const user = { email: 'email' };
      mockUsersService.findByUsername.mockResolvedValue(user);
      mockRedisService.client.get.mockResolvedValue(null);

      await expect(service.resetPass(user as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('Should throw BadRequestException if the code is invalid', async () => {
      const user = {code: '4321' };
      mockUsersService.findByUsername.mockResolvedValue(user);
      mockRedisService.client.get.mockResolvedValue('1234');

      await expect(service.resetPass(user as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('Should reset the user password and do the required operations', async () => {
      const user = {
        email: 'email',
        code: '1234',
        username: 'username',
      };
      mockUsersService.findByUsername.mockResolvedValue(user);
      mockRedisService.client.get.mockResolvedValue('1234');

      const res = await service.resetPass(user as any);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        data: { password: 'hashed-value' },
        where: { username: user.username },
      });
      expect(mockRedisService.client.del).toHaveBeenCalledWith(
       redisKeys.verificationCode(user.email),
      );
      expect(res).toStrictEqual({ message: expect.any(String) });
    });
  });
});
