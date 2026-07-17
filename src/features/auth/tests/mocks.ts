import { FastifyReply } from 'fastify';
import { vi } from 'vitest';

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

export const mockConfigService = {
  get: vi.fn(),
};

export const mockRedisService = {
  client: {
    hGet: vi.fn(),
    hSet: vi.fn(),
    hExpire: vi.fn(),
    hDel: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
};

export const mockUsersService = {
  findByID: vi.fn(),
  findByUsername: vi.fn(),
  findByEmail: vi.fn(),
};

export const mockMailerService = {
  SendResetPasswordCode: vi.fn(),
};

export const mockReply = {
  setCookie: vi.fn(),
  clearCookie: vi.fn(),
  send: vi.fn(),
} as unknown as FastifyReply;

export const mockAuthService = {
  signIn: vi.fn(),
  signOut: vi.fn(),
  refresh: vi.fn(),
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
};
