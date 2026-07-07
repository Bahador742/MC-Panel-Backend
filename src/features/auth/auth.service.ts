import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { resetPassDTO, signInDTO } from 'src/type & schema/schema/auth';
import { compare } from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from 'src/services/redis/redis.service';
import genCode from 'src/utils/gen-code';
import { MailerService } from 'src/services/mailer/mailer.service';
import genHash from 'src/utils/gen-hash';
import { ConfigService } from '@nestjs/config';
import { UserModel } from 'src/generated/prisma/models';
import { FastifyReply, FastifyRequest } from 'fastify';

@Injectable()
export class AuthService {
  private readonly accessMaxAge = 60 * 15;
  private readonly refreshMaxAge = 60 * 60 * 24 * 60;
  private readonly accessTokenLabel = 'access-token';
  private readonly refreshTokenLabel = 'refresh-token';
  private readonly sessionIDLabel = 'session-ID';
  private readonly redisKeys = {
    userSession: (userId: number) => `user-session:${userId}`,
    verificationCode: (email: string) => `verification-code:${email}`,
  };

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

    const sessionID2 = sessionID ?? genCode();
    const key = this.redisKeys.userSession(userId);

    await this.redis.client.hSet(key, sessionID2, refreshToken);
    await this.redis.client.hExpire(key, sessionID2, this.refreshMaxAge);

    return {
      sessionID: sessionID2,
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

    return { accessToken, refreshToken, sessionID };
  }

  async signOut({ req, rep }: { req: FastifyRequest; rep: FastifyReply }) {
    const sessionID = req.cookies[this.sessionIDLabel];
    const refreshToken = req.cookies[this.refreshTokenLabel];
    if (refreshToken && sessionID) {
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

      rep.clearCookie(this.accessTokenLabel);
      rep.clearCookie(this.refreshTokenLabel);
      rep.clearCookie(this.sessionIDLabel);
      return rep.send({ message: 'Signed out successfully!' });
    }
    throw new BadRequestException('You are not signed in');
  }

  async refresh({ req, rep }: { req: FastifyRequest; rep: FastifyReply }) {
    const refreshToken = req.cookies[this.refreshTokenLabel];
    const sessionID = req.cookies[this.sessionIDLabel];

    if (!refreshToken)
      throw new BadRequestException('Refresh token is reqired!');
    if (!sessionID) throw new BadRequestException('SessionID is required!');

    try {
      const payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.jwtRefreshConfig.secret,
      });
      const session = await this.redis.client.hGet(
        this.redisKeys.userSession(payload.sub),
        sessionID,
      );

      if (!session) throw new BadRequestException('Session not found');

      const redisRefreshToken = JSON.parse(session);

      if (redisRefreshToken !== refreshToken)
        throw new BadRequestException('Invalid refresh token');

      const user = await this.users.findByID(payload.sub);

      const accessToken = await this.signAccessToken(user!);

      const { refreshToken: newRefreshToken } = await this.signRefreshToken(
        user?.id!,
        sessionID,
      );

      rep.setCookie(this.accessTokenLabel, accessToken, {
        ...this.jwtCookieOptions,
        maxAge: this.accessMaxAge,
      });
      rep.setCookie(this.refreshTokenLabel, newRefreshToken, {
        ...this.jwtCookieOptions,
        maxAge: this.refreshMaxAge,
      });
      return rep.send({ message: 'Tokens refreshed successfully!' });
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
    data,
    req,
    rep,
  }: {
    data: resetPassDTO;
    req: FastifyRequest;
    rep: FastifyReply;
  }) {
    try {
      const user = await this.users.findByUsername(data.username);
      if (!user) throw new BadRequestException('User not found');

      const redisCode = await this.redis.client.get(
        this.redisKeys.verificationCode(user.email),
      );
      if (!redisCode)
        throw new BadRequestException('Your code is expired get a new one');

      if (redisCode !== data.code)
        throw new BadRequestException('Invalid code');

      const password = await genHash(data.newPass, 12);

      await this.prisma.user.update({
        data: { password },
        where: { username: data.username },
      });
      await this.redis.client.del(this.redisKeys.verificationCode(user.email));

      if (data.signIn)
        this.signIn({ data: { password, username: data.username }, req, rep });

      return { message: 'Password changed successfully.' };
    } catch (error) {
      throw new BadRequestException('Invalid refresh token');
    }
  }
}
