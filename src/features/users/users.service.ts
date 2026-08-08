import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { AddUserDto, EditUserDto } from 'src/type & schema/schema/users';
import genHash from 'src/utils/gen-hash';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({ where: { username } });
  }
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }
  async findByID(id: number) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async getUsers() {
    return this.prisma.user.findMany();
  }

  async addUser(data: AddUserDto) {
    const dupUsername = await this.findByUsername(data.username);
    const dupEmail = await this.findByEmail(data.email);

    if (dupUsername)
      throw new ConflictException(
        'A user with the given username already exists!',
      );
    if (dupEmail)
      throw new ConflictException('A User with the given email already exists');

    const hashedPassword = await genHash(data.password, 12);

    await this.prisma.user.create({
      data: { ...data, password: hashedPassword },
    });
    return { message: 'User created successfully!' };
  }

  async delUser({
    userId,
    accessToken,
  }: {
    userId: number;
    accessToken: string;
  }) {
    const payload = await this.jwt.verifyAsync(accessToken, {
      secret: this.config.get('jwt.accessToken').secret,
    });
    if (userId === payload.sub)
      throw new BadRequestException("You can't delete yourself!");
    const user = await this.findByID(userId);
    if (!payload.isAdmin && user?.isAdmin)
      throw new BadRequestException('You cannot delete an admin');

    if (userId) await this.prisma.user.delete({ where: { id: userId } });
    return { message: 'User deleted successfully!' };
  }

  async editUser({ data, token }: { data: EditUserDto; token: string }) {
    const user = await this.findByID(data.id);
    const payload = await this.jwt.verifyAsync(token, {
      secret: this.config.get('jwt.accessToken').secret,
    });
    if (!payload.isAdmin && user?.isAdmin)
      throw new BadRequestException('You cannot edit an admin');
    const { id, ...dwid } = data;

    if (data.password) {
      const hashedPassword = await genHash(data.password, 12);
      await this.prisma.user.update({
        where: { id: data.id },
        data: { ...dwid, password: hashedPassword },
      });
    } else {
      await this.prisma.user.update({
        where: { id: data.id },
        data: dwid,
      });
    }
    return { message: 'User updated succesfully!' };
  }
}
