import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { OnEvent } from '@nestjs/event-emitter';
import { MinecraftService, type ServerState } from './minecraft.service';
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

  private metricsInterval?: NodeJS.Timeout;

  constructor(
    private readonly minecraftService: MinecraftService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private extractAccessToken(cookieHeader?: string): string | undefined {
    if (!cookieHeader) {
      return undefined;
    }

    const match = cookieHeader
      .split(';')
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${accessTokenLabel}=`));

    if (!match) {
      return undefined;
    }

    return decodeURIComponent(match.slice(`${accessTokenLabel}=`.length));
  }

  afterInit() {
    this.server.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const accessToken = this.extractAccessToken(
          socket.handshake.headers.cookie,
        );

        if (!accessToken) {
          return next(new Error('Unauthorized: no token provided'));
        }

        try {
          const payload = await this.jwt.verifyAsync(accessToken, {
            secret: this.config.get('jwt.accessToken').secret,
          });

          const isAdmin = Boolean(payload.isAdmin);

          const permissions: Permission[] = payload.permissions ?? [];

          const hasConsole =
            isAdmin || permissions.includes(Permission.CONSOLE);

          const hasDashboard =
            isAdmin || permissions.includes(Permission.DASHBOARD);

          if (!hasConsole && !hasDashboard) {
            return next(new Error('Forbidden: no access to Minecraft gateway'));
          }

          socket.user = {
            isAdmin,
            permissions,
          };

          next();
        } catch {
          next(new Error('Unauthorized: invalid token'));
        }
      } catch {
        next(new Error('Unauthorized: invalid token'));
      }
    });
    this.server.on('connection', (socket: AuthenticatedSocket) => {
      const isAdmin = socket.user?.isAdmin ?? false;
      const permissions = socket.user?.permissions ?? [];

      const hasConsole = isAdmin || permissions.includes(Permission.CONSOLE);

      const hasDashboard =
        isAdmin || permissions.includes(Permission.DASHBOARD);

      if (hasConsole) {
        socket.join('console');
        socket.emit('logs:init', this.minecraftService.getLogs());
        socket.emit('errors:init', this.minecraftService.getErrors());
      }

      if (hasDashboard) {
        socket.join('dashboard');
        socket.emit('stats', this.minecraftService.getState());
      }
    });

    this.metricsInterval = setInterval(async () => {
      const usage = await this.minecraftService.getMinecraftRamUsage();

      if (!usage) {
        return;
      }

      this.server.to('dashboard').emit('metrics', {
        cpu: usage.cpu,
        ram: usage.ram,
      });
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
  handleStats(stats: ServerState) {
    this.server.to('dashboard').emit('stats', stats);
  }
}
