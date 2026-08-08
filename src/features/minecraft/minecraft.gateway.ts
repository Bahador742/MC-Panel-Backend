import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { OnEvent } from '@nestjs/event-emitter';
import { MinecraftService } from './minecraft.service';
import { Permission } from 'src/type & schema/types/user-permissions';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { accessTokenLabel } from '../auth/vars';

interface AuthenticatedSocket extends Socket {
  user?: {
    isAdmin: boolean;
    permissions: Permission[];
  };
}

@WebSocketGateway({
  namespace: '/minecraft',
  cors: {
    origin: process.env.FRONTEND_URL,
    credentials: true,
  },
})
export class MinecarftGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  constructor(
    private minecraftService: MinecraftService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  private extractAccessToken(
    cookieHeader: string | undefined,
  ): string | undefined {
    if (!cookieHeader) return undefined;

    const match = cookieHeader
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${accessTokenLabel}=`));

    if (!match) return undefined;

    return decodeURIComponent(match.slice(`${accessTokenLabel}=`.length));
  }

  afterInit() {
    this.server.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const accessToken = this.extractAccessToken(
          socket.handshake.headers.cookie,
        );

        if (!accessToken)
          return next(new Error('Unauthorized: no token provided'));

        try {
          const payload = await this.jwt.verifyAsync(accessToken, {
            secret: this.config.get('jwt.accessToken').secret,
          });

          if (
            !payload.isAdmin &&
            !payload.permissions.includes(Permission.DASHBOARD)
          )
            return next(new Error('Forbidden: admin access required'));

          const hasConsole =
            payload.isAdmin || payload.permissions.includes(Permission.CONSOLE);
          const hasDashboard =
            payload.isAdmin ||
            payload.permissions.includes(Permission.DASHBOARD);

          if (!hasConsole && !hasDashboard) {
            return next(new Error('Forbidden: no access to this gateway'));
          }

          socket.user = payload;
          next();
        } catch (error) {
          next(new Error('Unauthorized: invalid token'));
        }
      } catch {
        next(new Error('Unauthorized: invalid token'));
      }
    });

    this.server.on('connection', (socket: AuthenticatedSocket) => {
      if (
        socket.user?.isAdmin ||
        socket.user?.permissions.includes(Permission.CONSOLE)
      ) {
        socket.join('console');
      }
      if (
        socket.user?.isAdmin ||
        socket.user?.permissions.includes(Permission.DASHBOARD)
      ) {
        socket.join('dashboard');
      }
    });

    setInterval(async () => {
      const usage = await this.minecraftService.getMinecraftRamUsage();
      if (usage) {
        this.server.to('dashboard').emit('metrics', {
          cpu: usage.cpu,
          ram: usage.ram
        });
      }
    }, 2000);
  }

  @OnEvent('minecraft.logs')
  handleLog(log: string) {
    this.server.to('console').emit('logs', log);
  }

  @OnEvent('minecraft.errors')
  handleError(error: string) {
    this.server.to('console').emit('errors', error);
  }

  @OnEvent('minecraft.stats')
  handleStats(stats: string) {
    this.server.to('dashboard').emit('stats', stats);
  }
}
