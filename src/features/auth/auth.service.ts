import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from 'src/services/redis/redis.service';
import genCode from 'src/utils/gen-code';
import { MailerService } from 'src/services/mailer/mailer.service';
import genHash from 'src/utils/gen-hash';
import { ConfigService } from '@nestjs/config';
import { UserModel } from 'src/generated/prisma/models';
import { redisKeys } from './vars';
import { ResetPassDto, SignInDto } from 'src/type & schema/schema/auth';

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
    const refreshPayload = { sub: userId, jti: genCode() };
    const refreshToken = await this.jwt.signAsync(
      refreshPayload,
      this.jwtRefreshConfig,
    );

    const sessionID2 = sessionID ?? genCode();
    const key = redisKeys.userSession(userId);

    await this.redis.client.hSet(key, sessionID2, refreshToken);
    await this.redis.client.hExpire(key, sessionID2, 60 * 60 * 24 * 60);

    return {
      sessionID: sessionID2,
      refreshToken,
    };
  }

  async signIn(data: SignInDto) {
    const user = await this.users.findByUsername(data.username);
    if (!user) throw new BadRequestException('User not found');
    
    const isValid = await bcrypt.compare(data.password, user.password);
    if (!isValid) throw new BadRequestException("Passwords don't match");

    const accessToken = await this.signAccessToken(user);
    const { sessionID, refreshToken } = await this.signRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      sessionID,
      permissions: user.permissions,
      isAdmin: user.isAdmin 
    };
  }

  async signOut({
    sessionID,
    refreshToken,
  }: {
    sessionID: string;
    refreshToken: string;
  }) {
    const payload = await this.jwt.verifyAsync(refreshToken, {
      secret: this.jwtRefreshConfig.secret,
    });
    const userId = payload.sub;
    await this.redis.client.hDel(redisKeys.userSession(userId), sessionID);
  }

  async refresh({
    refreshToken,
    sessionID,
  }: {
    refreshToken: string;
    sessionID: string;
  }) {
    const payload = await this.jwt.verifyAsync(refreshToken, {
      secret: this.jwtRefreshConfig.secret,
    });
    const session = await this.redis.client.hGet(
      redisKeys.userSession(payload.sub),
      sessionID,
    );

    if (!session) throw new BadRequestException('Session not found');

    if (session !== refreshToken)
      throw new BadRequestException('Invalid refresh token');

    const user = await this.users.findByID(payload.sub);

    const accessToken = await this.signAccessToken(user!);

    const { refreshToken: newRefreshToken } = await this.signRefreshToken(
      user?.id!,
      sessionID,
    );

    return { accessToken, newRefreshToken };
  }

  async me(token: string) {
    const payload = await this.jwt.verifyAsync(token, {
      secret: this.jwtAccessConfig.secret,
    });
    const user = await this.users.findByID(payload.sub);
    return user;
  }

  async forgotPass(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new BadRequestException('User not found');

    const prevCode = await this.redis.client.get(
      redisKeys.verificationCode(email),
    );

    if (prevCode)
      throw new BadRequestException(
        'Your current verification code is still valid!',
      );

    const code = genCode(3);

    await this.mailer.SendResetPasswordCode(email, code);
    await this.redis.client.set(redisKeys.verificationCode(email), code, {
      expiration: { type: 'EX', value: 300 },
    });

    return { message: 'Verification code was sent to your email.' };
  }

  async resetPass(data: ResetPassDto) {
    const user = await this.users.findByEmail(data.email);
    if (!user) throw new BadRequestException('User not found');

    const redisCode = await this.redis.client.get(
      redisKeys.verificationCode(user.email),
    );
    if (!redisCode)
      throw new BadRequestException('Your code is expired get a new one');

    if (redisCode !== data.code) throw new BadRequestException('Invalid code');

    const password = await genHash(data.newPass, 12);

    await this.prisma.user.update({
      data: { password },
      where: { email: data.email },
    });
    await this.redis.client.del(redisKeys.verificationCode(user.email));

    if (data.signIn)
      return this.signIn({ password: data.newPass, username: user.username });
  }
}
