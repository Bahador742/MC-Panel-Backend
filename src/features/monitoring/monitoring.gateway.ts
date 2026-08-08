import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import si from 'systeminformation';
import formatGB from 'src/utils/format-gb';

@WebSocketGateway({
  namespace: '/monitoring',
  cors: {
    origin: "http://localhost:5173",
    credentials: true,
  },
})
export class MonitoringGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  private diskStats: any;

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
      total: formatGB(rootFs.size),
      used: formatGB(rootFs.used),
      available: formatGB(rootFs.available),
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
          total: formatGB(mem.total),
          active: formatGB(mem.active),
          available: formatGB(mem.available),
          swapTotal: formatGB(mem.swaptotal),
          swapUsed: formatGB(mem.swapused),
          swapFree: formatGB(mem.swapfree),
        },
        disk: this.diskStats,
      });
    }, 2500);
  }
}
