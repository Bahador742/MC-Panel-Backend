import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { MinecraftService } from './minecraft.service';
import { OnEvent } from '@nestjs/event-emitter';
import formatGB from 'src/utils/format-gb';

@WebSocketGateway({
  namespace: '/minecraft',
  cors: {
    origin: process.env.FRONTEND_URL,
  },
})
export class MinecarftGateway {
  @WebSocketServer()
  server!: Server;
  constructor(private minecraftService: MinecraftService) {}
  
  @OnEvent('minecraft.logs')
  handleLog(log: string) {
    this.server.emit('logs', log);
  }

  @OnEvent('minecraft.stats')
  handleStats(stats: string) {
    this.server.emit('stats', stats);
  }

  @OnEvent('minecraft.errors')
  handleError(error: string) {
    this.server.emit('errors', error);
  }

  afterInit() {
    setInterval(async () => {
      const usage = await this.minecraftService.getRamUsage();
      if (usage) {
        this.server.emit('ram', formatGB(usage.memory));
      }
    }, 2000);
  }
}
