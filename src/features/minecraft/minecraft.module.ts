import { Module } from '@nestjs/common';
import { MinecraftController } from './minecraft.controller';
import { MinecraftService } from './minecraft.service';
import { MinecarftGateway } from './minecraft.gateway';

@Module({
  controllers: [MinecraftController],
  providers: [MinecraftService, MinecarftGateway],
})
export class MinecraftModule {}
