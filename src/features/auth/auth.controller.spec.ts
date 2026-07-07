import { FastifyReply } from 'fastify';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';

export const mockPrismaService = {
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
};

export const mockJwtService = {
  verifyAsync: vi.fn(),
  signAsync: vi.fn(),
};

const mockReply = {
  setCookie: vi.fn().mockReturnThis(),
  send: vi.fn(),
} as unknown as FastifyReply;

const mockAuthService = {
  signIn: vi.fn(),
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
};

const mockConfigService = {
  get: vi.fn(),
};

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    controller = module.get(AuthController);
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should not sign in if user is already signed in', async () => {
    const dto = {
      username: 'bahador',
      password: '12344321',
    };

    const mockRequest = {
      cookies: { 'session-ID': 'foo-sessionID' },
    } as any;

    await expect(
      controller.signIn(dto, mockRequest, mockReply),
    ).rejects.toThrow(BadRequestException);
  });

  it('should set auth cookies', async () => {
    const dto = {
      username: 'bahador',
      password: '12344321',
    };
    const mockRequest = {
      cookies: {},
    } as any;

    mockAuthService.signIn.mockResolvedValue({
      accessToken: 'foo-token',
      refreshToken: 'foo-token',
      sessionID: 'foo-sessionID',
    });
    mockConfigService.get.mockReturnValue({ foo: 'foo' });
    await controller.signIn(dto, mockRequest, mockReply);

    expect(mockReply.setCookie).toHaveBeenCalledWith(
      'access-token',
      'foo-token',
      { foo: 'foo', maxAge: 60 * 15 },
    );
    expect(mockReply.setCookie).toHaveBeenCalledWith(
      'refresh-token',
      'foo-token',
      { foo: 'foo', maxAge: 60 * 60 * 24 * 60 },
    );
    expect(mockReply.setCookie).toHaveBeenCalledWith(
      'session-ID',
      'foo-sessionID',
      { foo: 'foo' },
    );
  });
});
