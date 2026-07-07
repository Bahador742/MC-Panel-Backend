import {
  BadRequestException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/services/prisma/prisma.service';
import {
  addQuickActionDTO,
  addUserDTO,
  editUserDTO,
} from 'src/type & schema/schema/users';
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

  async addUser(data: addUserDTO) {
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
    accessToken: string | undefined;
  }) {
    if (!accessToken) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync(accessToken, {
        secret: this.config.get('jwt.accessToken').secret,
      });

      if (userId === payload.sub)
        throw new BadRequestException("You can't delete yourself!");

      if (userId) await this.prisma.user.delete({ where: { id: userId } });
      return { message: 'User deleted successfully!' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new UnauthorizedException('You are not signed in');
    }
  }

  async editUser(data: editUserDTO) {
    if (data.password) {
      const hashedPassword = await genHash(data.password, 12);
      await this.prisma.user.update({
        where: { username: data.username },
        data: { ...data, password: hashedPassword },
      });
    } else {
      await this.prisma.user.update({
        where: { username: data.username },
        data,
      });
    }
    return { message: 'User updated succesfully!' };
  }

  async addQuickAction(data: addQuickActionDTO) {
    await this.prisma.quickAction.create({
      data,
    });
    return { message: 'Quick action added successfully!' };
  }

  async deleteQuickAction(id: number) {
    await this.prisma.quickAction.delete({
      where: { id:Number(id) },
    });
    return { message: 'Quick action deleted successfully!' };
  }

  async getQuickActions(userId: number) {
    const quickActions = await this.prisma.quickAction.findMany({
      where: { userId },
    });
    return { quickActions, message: 'Quick action added successfully!' };
  }
}
