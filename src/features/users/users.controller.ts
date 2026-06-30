import {
  Body,
  Controller,
  Delete,
  Post,
  Put,
  Query,
  Req,
  UsePipes,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation';
import {
  type addUserDTO,
  addUserSchema,
  type editUserDTO,
  editUserSchema,
} from 'src/type & schema/schema/users';
import { type FastifyRequest } from 'fastify';

@Controller('users')
export class UsersController {
  constructor(private readonly UsersService: UsersService) {}

  @Post('add-user')
  @Permissions(Permission.USERSMANAGER)
  @UsePipes(new ZodValidationPipe(addUserSchema))
  async addUser(@Body() body: addUserDTO) {
    return this.UsersService.addUser(body);
  }

  @Delete('del-user')
  @Permissions(Permission.USERSMANAGER)
  async delUser(@Query('id') id: number, @Req() req: FastifyRequest) {
    const accessToken = req.cookies['access-token'];
    return this.UsersService.delUser({ userId: Number(id), accessToken });
  }

  @Put('edit-user')
  @Permissions(Permission.USERSMANAGER)
  @UsePipes(new ZodValidationPipe(editUserSchema))
  async editUser(@Body() body: editUserDTO) {
    return this.UsersService.editUser(body);
  }
}
