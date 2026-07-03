import { Body, Controller, Post } from '@nestjs/common';
import { MinecraftService } from './minecraft.service';

@Controller('minecraft')
export class MinecraftController {
  constructor(private minecraftService: MinecraftService) {}

  @Post('start')
  start() {
    return this.minecraftService.start();
  }

  @Post('stop')
  stop() {
    return this.minecraftService.stop();
  }

  @Post('kill')
  kill() {
    return this.minecraftService.kill();
  }

  @Post('restart')
  restart() {
    return this.minecraftService.restart();
  }

  @Post('command')
  command(@Body() body: any) {
    return this.minecraftService.command(body.cmd);
  }
}
