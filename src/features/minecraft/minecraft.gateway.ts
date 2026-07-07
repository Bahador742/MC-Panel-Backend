import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { MinecraftService } from './minecraft.service';
import { OnEvent } from '@nestjs/event-emitter';

@WebSocketGateway({
  namespace: '/minecraft',
  cors: {
    origin: 'http://localhost:3000',
  },
})
export class MinecarftGateway {
  @WebSocketServer()
  server!: Server;
  constructor(private minecraftService: MinecraftService) {}
  private formatGB(bytes: number): string {
    return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  }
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
        this.server.emit('ram', this.formatGB(usage.memory));
      }
    }, 2000);
  }
}
