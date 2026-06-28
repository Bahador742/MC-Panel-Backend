import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { signInDTO } from 'src/type & schema/schema/auth';
import { compare } from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private users: UsersService,
    private jwt: JwtService,
  ) {}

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

    const refreshPayload = { sub: user.id };
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: 'oijhwuigewuctb78ewbt7vbgt76weg6ywebvwefvt7bt7',
      expiresIn: '60d',
    });

    return {
      accessToken,
      refreshToken,
    };
  }
}
