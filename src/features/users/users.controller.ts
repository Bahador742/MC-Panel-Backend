import {
  Body,
  Controller,
  Delete,
  Get,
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
  type addQuickActionDTO,
  addQuickActionSchema,
  type addUserDTO,
  addUserSchema,
  type editUserDTO,
  editUserSchema,
} from 'src/type & schema/schema/users';
import { type FastifyRequest } from 'fastify';

@Controller('users')
@Permissions(Permission.USERSMANAGER)
export class UsersController {
  constructor(private readonly UsersService: UsersService) {}

  @Get('get-users')
  async getUsers() {
    return this.UsersService.getUsers();
  }

  @Post('add-user')
  @UsePipes(new ZodValidationPipe(addUserSchema))
  async addUser(@Body() body: addUserDTO) {
    return this.UsersService.addUser(body);
  }

  @Delete('del-user')
  async delUser(@Query('id') id: number, @Req() req: FastifyRequest) {
    const accessToken = req.cookies['access-token'];
    return this.UsersService.delUser({ userId: Number(id), accessToken });
  }

  @Put('edit-user')
  @UsePipes(new ZodValidationPipe(editUserSchema))
  async editUser(@Body() body: editUserDTO) {
    return this.UsersService.editUser(body);
  }

  @Post('add-quick-action')
  @UsePipes(new ZodValidationPipe(addQuickActionSchema))
  async addQuickAction(@Body() body: addQuickActionDTO) {
    return this.UsersService.addQuickAction(body);
  }

  @Delete('delete-quick-action')
  async deleteQuickAction(@Query('id') id: number) {
    return this.UsersService.deleteQuickAction(id);
  }

  @Get('get-quick-actions')
  async getQuickActions(@Query('userId') userId: number) {
    return this.UsersService.getQuickActions(userId);
  }
}
