import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { signInDTO } from 'src/type & schema/schema/auth';
import { compare } from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from 'src/services/redis/redis.service';
import genCode from 'src/utils/gen-code';
import { MailerService } from 'src/services/mailer/mailer.service';
import genHash from 'src/utils/gen-hash';
import { ConfigService } from '@nestjs/config';
import { UserModel } from 'src/generated/prisma/models';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private users: UsersService,
    private jwt: JwtService,
    private mailer: MailerService,
    private config: ConfigService,
  ) {}

  private get jwtAccessConfig() {
    return this.config.get('jwt.accessToken');
  }

  private get jwtRefreshConfig() {
    return this.config.get('jwt.refreshToken');
  }

  private readonly redisKeys = {
    userSession: (userId: number) => `user-session:${userId}`,
    verificationCode: (email: string) => `verification-code:${email}`,
  };

  async signAccessToken(user: UserModel) {
    const payload = {
      sub: user.id,
      permissions: user.permissions,
      username: user.username,
      email: user.email,
      isAdmin: user.isAdmin,
    };
    return this.jwt.signAsync(payload, this.jwtAccessConfig);
  }

  async signRefreshToken(userId: number, sessionID?: string) {
    const refreshPayload = { sub: userId };
    const refreshToken = await this.jwt.signAsync(
      refreshPayload,
      this.jwtRefreshConfig,
    );
    const generatedSessionID = await genCode();
    await this.redis.client.hSet(
      this.redisKeys.userSession(userId),
      sessionID ? sessionID : generatedSessionID,
      JSON.stringify({
        refreshToken,
        expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
        createdAt: Date.now(),
      }),
    );
    return {
      sessionID: sessionID ? sessionID : generatedSessionID,
      refreshToken,
    };
  }

  async signIn(data: signInDTO) {
    const user = await this.users.findByUsername(data.username);
    if (!user) throw new BadRequestException('User not found');

    const isValid = await compare(data.password, user.password);
    if (!isValid) throw new BadRequestException("Passwords don't match");

    const accessToken = await this.signAccessToken(user);
    const { sessionID, refreshToken } = await this.signRefreshToken(user.id);
    return {
      accessToken,
      refreshToken,
      sessionID,
    };
  }

  async signOut({
    refreshToken,
    sessionID,
  }: {
    refreshToken: string;
    sessionID: string;
  }) {
    try {
      const payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.jwtRefreshConfig.secret,
      });
      const userId = payload.sub;
      await this.redis.client.hDel(
        this.redisKeys.userSession(userId),
        sessionID,
      );
    } catch (error) {
      throw new BadRequestException('Invalid refresh token');
    }
  }

  async refresh({
    refreshToken,
    sessionID,
  }: {
    refreshToken: string | undefined;
    sessionID: string | undefined;
  }) {
    if (!refreshToken) throw new BadRequestException('Refresh token not found');
    if (!sessionID) throw new BadRequestException('SessionID is required!');

    try {
      const payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.jwtRefreshConfig.secret,
      });
      const session = await this.redis.client.hGet(
        this.redisKeys.userSession(payload.sub),
        sessionID,
      );

      if (!session) throw new UnauthorizedException('Not ');

      const redisRefreshToken = JSON.parse(session).refreshToken;
      if (redisRefreshToken !== refreshToken)
        throw new BadRequestException('Invalid refresh token');

      const user = await this.users.findByID(payload.sub);

      const accessToken = await this.signAccessToken(user!);
      const { refreshToken: newRefreshToken } = await this.signRefreshToken(
        user?.id!,
        sessionID,
      );

      return { accessToken, newRefreshToken };
    } catch (error) {
      throw new BadRequestException('Invalid refresh token');
    }
  }

  async forgotPass(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new BadRequestException('User not found');
    const prevCode = await this.redis.client.get(
      this.redisKeys.verificationCode(email),
    );

    if (prevCode)
      throw new BadRequestException(
        'Your current verification code is still valid!',
      );

    const code = genCode(3);

    await this.mailer.SendResetPasswordCode(email, code);
    await this.redis.client.set(this.redisKeys.verificationCode(email), code, {
      expiration: { type: 'EX', value: 900 },
    });

    return { message: 'Verification code was sent to your email.' };
  }

  async resetPass({
    accessToken,
    newPass,
    code,
  }: {
    accessToken: string;
    newPass: string;
    code: string;
  }) {
    try {
      const payload = await this.jwt.verifyAsync(accessToken, {
        secret: this.jwtAccessConfig.secret,
      });
      const userId = payload.sub;
      const user = await this.users.findByID(userId);
      if (!user) throw new BadRequestException('User not found');

      const redisCode = await this.redis.client.get(
        this.redisKeys.verificationCode(user.email),
      );
      if (!redisCode)
        throw new BadRequestException('Your code is expired get a new one.');

      if (redisCode !== code) throw new BadRequestException('Invalid code');

      const password = await genHash(newPass, 12);

      await this.prisma.user.update({
        data: { password },
        where: { id: userId },
      });
      await this.redis.client.del(this.redisKeys.verificationCode(user.email));

      return { message: 'Password changed successfully.' };
    } catch (error) {
      throw new BadRequestException('Invalid refresh token');
    }
  }
}
