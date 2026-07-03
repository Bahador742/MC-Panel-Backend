import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import si from 'systeminformation';

@WebSocketGateway({
  cors: {
    origin: 'http://localhost:3000',
  },
})
@Permissions(Permission.DASHBOARD)
export class MonitoringGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  private diskStats: any;

  private formatGB(bytes: number): string {
    return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  }

  private async updateDiskStats() {
    const [disks, fileSystems] = await Promise.all([
      si.diskLayout(),
      si.fsSize(),
    ]);

    const diskInfo = disks[0];
    const rootFs = fileSystems.find((fs) => fs.mount === '/') ?? fileSystems[0];

    this.diskStats = {
      type: diskInfo.type,
      model: diskInfo.name,
      total: this.formatGB(rootFs.size),
      used: this.formatGB(rootFs.used),
      available: this.formatGB(rootFs.available),
      percent: rootFs.use.toFixed(1),
    };
  }

  afterInit() {
    this.updateDiskStats();

    setInterval(() => this.updateDiskStats(), 20 * 60 * 1000);

    setInterval(async () => {
      const [load, mem] = await Promise.all([si.currentLoad(), si.mem()]);

      this.server.emit('stats', {
        cpu: load.currentLoad.toFixed(1),
        ram: {
          total: this.formatGB(mem.total),
          active: this.formatGB(mem.active),
          available: this.formatGB(mem.available),
          swapTotal: this.formatGB(mem.swaptotal),
          swapUsed: this.formatGB(mem.swapused),
          swapFree: this.formatGB(mem.swapfree),
        },
        disk: this.diskStats,
        
      });
    }, 2000);
  }
}
