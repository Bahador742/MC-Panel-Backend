import {
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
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

  @OnEvent('minecraft.logs')
  handleLog(log: string) {
    this.server.emit('logs', log);
  }

  @OnEvent('minecraft.errors')
  handleError(error: string) {
    this.server.emit('errors', error);
  }
}
