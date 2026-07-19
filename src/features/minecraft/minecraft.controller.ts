import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { MinecraftService } from './minecraft.service';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import { AddQuickActionDto } from 'src/type & schema/schema/users';

@Controller('minecraft')
export class MinecraftController {
  constructor(private minecraftService: MinecraftService) {}

  @Post('start')
  @Permissions(Permission.DASHBOARD)
  start() {
    return this.minecraftService.start();
  }

  @Post('stop')
  @Permissions(Permission.DASHBOARD)
  stop() {
    return this.minecraftService.stop();
  }

  @Post('kill')
  @Permissions(Permission.DASHBOARD)
  kill() {
    return this.minecraftService.kill();
  }

  @Post('restart')
  @Permissions(Permission.DASHBOARD)
  restart() {
    return this.minecraftService.restart();
  }

  // console

  @Post('command')
  @Permissions(Permission.CONSOLE)
  command(@Body() body: any) {
    return this.minecraftService.command(body.cmd);
  }

  @Get('get-quick-actions')
  async getQuickActions(@Query('userId') userId: number) {
    return this.minecraftService.getQuickActions(userId);
  }

  @Post('add-quick-action')
  async addQuickAction(@Body() body: AddQuickActionDto) {
    return this.minecraftService.addQuickAction(body);
  }

  @Delete('delete-quick-action')
  async deleteQuickAction(@Query('id') id: number) {
    return this.minecraftService.deleteQuickAction(id);
  }
}
