import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common';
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
  @Post('change-start-script')
  @Permissions(Permission.DASHBOARD)
  changeStartScript(@Body() body) {
    return this.minecraftService.changeStartScript(body.startscript);
  }

  @Post('change-serverip')
  @Permissions(Permission.DASHBOARD)
  changeServerIP(@Body() body) {
    return this.minecraftService.changeServerIP(body.serverip);
  }
  @Get('get-serverip')
  @Permissions(Permission.DASHBOARD)
  getServerIP() {
    return this.minecraftService.getServerIP();
  }

  @Get('get-start-script')
  @Permissions(Permission.DASHBOARD)
  getStartScript() {
    return this.minecraftService.getServerStartScript();
  }
  // console

  @Post('command')
  @Permissions(Permission.CONSOLE)
  command(@Body() body: any) {
    return this.minecraftService.command(body.cmd);
  }

  @Get('get-quick-actions')
  async getQuickActions(@Query('userId') userId: string) {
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
