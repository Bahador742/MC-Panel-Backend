import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { signInDTO } from 'src/type & schema/schema/auth';
import { compare } from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from 'src/services/redis/redis.service';
import genCode from 'src/utils/gen-code';
import { MailerService } from 'src/services/mailer/mailer.service';
import genHash from 'src/utils/gen-hash';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private users: UsersService,
    private jwt: JwtService,
    private mailer: MailerService,
  ) {}

  async signRefreshToken(userId: number) {
    const refreshPayload = { sub: userId };
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: 'oijhwuigewuctb78ewbt7vbgt76weg6ywebvwefvt7bt7',
      expiresIn: '60d',
    });
    const sessionID = await genCode();
    await this.redis.client.hSet(
      `user-session:${userId}`,
      sessionID,
      JSON.stringify({
        refreshToken,
        expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
        createdAt: Date.now(),
      }),
    );
    return { sessionID, refreshToken };
  }

  async signIn(data: signInDTO) {
    const user = await this.users.findByUsername(data.username);
    if (!user) throw new BadRequestException('User not found');

    const isValid = await compare(data.password, user.password);
    if (!isValid) throw new BadRequestException("Passwords don't match");

    const accessPayload = { sub: user.id, user };
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: '0y8t87yni3u4y8jc8n13yn78cygbubguvbgyguwbgugfv',
      expiresIn: '15m',
    });
    const { sessionID, refreshToken } = await this.signRefreshToken(user.id);
    return {
      accessToken,
      refreshToken,
      sessionID,
    };
  }

  async signOut({ userId, sessionID }: { userId: number; sessionID: string }) {
    await this.redis.client.hDel(`user-session:${userId}`, sessionID);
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

    const payload = await this.jwt.verifyAsync(refreshToken, {
      secret: 'oijhwuigewuctb78ewbt7vbgt76weg6ywebvwefvt7bt7',
    });
    const user = await this.users.findByID(payload.sub);

    const accessPayload = { sub: user?.id, user };
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: '0y8t87yni3u4y8jc8n13yn78cygbubguvbgyguwbgugfv',
      expiresIn: '15m',
    });
    const refreshPayload = { sub: user?.id };
    const newRefreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: 'oijhwuigewuctb78ewbt7vbgt76weg6ywebvwefvt7bt7',
      expiresIn: '60d',
    });

    await this.redis.client.hSet(
      `user-session:${user?.id}`,
      sessionID,
      JSON.stringify({
        refreshToken: newRefreshToken,
        expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
        createdAt: Date.now(),
      }),
    );

    return { accessToken, newRefreshToken };
  }

  async forgotPass(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new BadRequestException('User not found');
    const prevCode = await this.redis.client.get(
      `verification-code:${user.email}`,
    );

    if (prevCode)
      throw new BadRequestException(
        'Your current verification code is still valid!',
      );

    const code = genCode(3);

    await this.mailer.SendResetPasswordCode(email, code);
    await this.redis.client.set(`verification-code:${user.email}`, code, {
      expiration: { type: 'EX', value: 900 },
    });

    return { message: 'Verification code was sent to your email.' };
  }

  async resetPass({
    id,
    newPass,
    code,
  }: {
    id: number;
    newPass: string;
    code: string;
  }) {
    const user = await this.users.findByID(id);
    if (!user) throw new BadRequestException('User not found');

    const redisCode = await this.redis.client.get(
      `verification-code:${user.email}`,
    );
    if (!redisCode)
      throw new BadRequestException('Your code is expired get a new one.');

    if (redisCode !== code) throw new BadRequestException('Invalid code');
    
    const password = await genHash(newPass, 12);

    await this.prisma.user.update({
      data: { password },
      where: { id },
    });
    await this.redis.client.del(`verification-code:${user.email}`);

    return { message: 'Password changed successfully.' };
  }
}
