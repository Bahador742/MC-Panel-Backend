import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import { type FastifyRequest } from 'fastify';
import { accessTokenLabel } from '../auth/vars';
import { AddUserDto, EditUserDto } from 'src/type & schema/schema/users';

@Controller('users')
@Permissions(Permission.USERSMANAGER)
export class UsersController {
  constructor(private readonly UsersService: UsersService) {}

  @Get('get-users')
  async getUsers() {
    return this.UsersService.getUsers();
  }

  @Post('add-user')
  async addUser(@Body() body: AddUserDto) {
    return this.UsersService.addUser(body);
  }

  @Delete('del-user')
  async delUser(@Query('id') id: number, @Req() req: FastifyRequest) {
    const accessToken = req.cookies?.[accessTokenLabel] ?? '';
    return this.UsersService.delUser({ userId: Number(id), accessToken });
  }

  @Put('edit-user')
  async editUser(@Req() req: FastifyRequest, @Body() body: EditUserDto) {
    const accessToken = req.cookies[accessTokenLabel];
    return this.UsersService.editUser({ data: body, token: accessToken ?? "" });
  }
}
