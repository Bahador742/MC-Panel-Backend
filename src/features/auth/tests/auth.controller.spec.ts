import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';
import { mockAuthService, mockConfigService, mockReply } from './mocks';
import {
  accessMaxAge,
  accessTokenLabel,
  refreshMaxAge,
  refreshTokenLabel,
  sessionIDLabel,
} from '../vars';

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

  describe('sign-in', () => {
    it('should not sign in if user is already signed in', async () => {
      const dto = {
        username: 'username',
        password: 'pass',
      };

      const mockRequest = {
        cookies: { [sessionIDLabel]: 'sessionID' },
      } as any;

      await expect(
        controller.signIn(dto, mockRequest, mockReply),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set auth cookies', async () => {
      const dto = {
        username: 'username',
        password: 'pass',
      };
      const mockRequest = {
        cookies: {},
      } as any;

      mockAuthService.signIn.mockResolvedValue({
        accessToken: 'actoken',
        refreshToken: 'rftoken',
        sessionID: 'sessionID',
      });

      mockConfigService.get.mockReturnValue({ foo: 'foo' });
      await controller.signIn(dto, mockRequest, mockReply);

      expect(mockReply.setCookie).toHaveBeenCalledWith(
        accessTokenLabel,
        'actoken',
        { foo: 'foo', maxAge: accessMaxAge },
      );
      expect(mockReply.setCookie).toHaveBeenCalledWith(
        refreshTokenLabel,
        'rftoken',
        { foo: 'foo', maxAge: refreshMaxAge },
      );
      expect(mockReply.setCookie).toHaveBeenCalledWith(
        sessionIDLabel,
        'sessionID',
        { foo: 'foo' },
      );
      expect(mockReply.send).toHaveBeenCalledWith({
        message: expect.any(String),
      });
    });
  });

  describe('sign-out', () => {
    it('should not sign out if user is not signed in', async () => {
      const mockRequest = {
        cookies: {},
      } as any;

      await expect(controller.signOut(mockRequest, mockReply)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should clear cookies and call authService.signOut with proper values', async () => {
      const mockRequest = {
        cookies: {
          [sessionIDLabel]: 'sessionID',
          [accessTokenLabel]: 'acToken',
          [refreshTokenLabel]: 'rfToken',
        },
      } as any;

      await controller.signOut(mockRequest, mockReply);

      expect(mockAuthService.signOut).toHaveBeenCalledWith({
        sessionID: 'sessionID',
        refreshToken: 'rfToken',
      });
      expect(mockReply.clearCookie).toHaveBeenCalledWith(accessTokenLabel);
      expect(mockReply.clearCookie).toHaveBeenCalledWith(refreshTokenLabel);
      expect(mockReply.clearCookie).toHaveBeenCalledWith(sessionIDLabel);
      expect(mockReply.send).toHaveBeenCalledWith({
        message: expect.any(String),
      });
    });
  });

  describe('refresh', () => {
    it('should not refresh if the requirements are not met (rfToken & sessionID)', async () => {
      const mockRequest = {
        cookies: {},
      } as any;

      await expect(controller.refresh(mockRequest, mockReply)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should call authService.refresh with proper values and set cookies', async () => {
      const mockRequest = {
        cookies: {
          [refreshTokenLabel]: 'rfToken',
          [sessionIDLabel]: 'sessionID',
        },
      } as any;

      mockAuthService.refresh.mockResolvedValue({
        accessToken: 'nacToken',
        newRefreshToken: 'nrfToken',
      });

      await controller.refresh(mockRequest, mockReply);

      expect(mockAuthService.refresh).toHaveBeenCalledWith({
        refreshToken: 'rfToken',
        sessionID: 'sessionID',
      });
      expect(mockReply.setCookie).toHaveBeenCalledWith(
        accessTokenLabel,
        'nacToken',
        { foo: 'foo', maxAge: accessMaxAge },
      );
      expect(mockReply.setCookie).toHaveBeenCalledWith(
        refreshTokenLabel,
        'nrfToken',
        { foo: 'foo', maxAge: refreshMaxAge },
      );
      expect(mockReply.send).toHaveBeenCalledWith({
        message: expect.any(String),
      });
    });
  });
});
