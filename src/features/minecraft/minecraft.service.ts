import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import path, { join } from 'path';
import { PrismaService } from 'src/services/prisma/prisma.service';
import pidusage from 'pidusage';
import fs from 'fs';

export enum ServerStatus {
  OFFLINE = 'Offline',
  STARTING = 'Starting',
  ONLINE = 'Online',
  STOPPING = 'Stopping',
  CRASHED = 'Crashed',
}

export interface ServerState {
  status: ServerStatus;
  playersOnline: Set<string>;
}

@Injectable()
export class MinecraftService {
  constructor(
    private eventEmitter: EventEmitter2,
    private prisma: PrismaService,
  ) {}
  public process?: ChildProcessWithoutNullStreams;
  private readonly minecraftPath = join(process.cwd(), 'minecraft');
  private formatGB(bytes: number): string {
    return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  }
  private state: ServerState = {
    status: ServerStatus.OFFLINE,
    playersOnline: new Set<string>(),
  };

  async start() {
    if (this.process) return;
    const serverConf = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });
    this.process = spawn(serverConf?.startScript!, {
      cwd: this.minecraftPath,
      shell: true,
    });

    this.process.on('close', (code) => {
      this.process = undefined;

      if (this.state.status === ServerStatus.STOPPING) {
        this.state.status = ServerStatus.OFFLINE;
      } else {
        this.state.status = ServerStatus.CRASHED;
      }
    });

    this.state.status = ServerStatus.STARTING;

    this.process.stdout.on('data', (data: Buffer) => {
      const log = data.toString();

      this.eventEmitter.emit('minecraft.logs', log);

      if (log.includes('Done (')) {
        this.state.status = ServerStatus.ONLINE;
      }

      const joinMatch = log.match(/: (.+) joined the game/);
      if (joinMatch) {
        this.state.playersOnline.add(joinMatch[1]);
      }

      const leaveMatch = log.match(/: (.+) left the game/);
      if (leaveMatch) {
        this.state.playersOnline.delete(leaveMatch[1]);
      }
    });

    this.process.stderr.on('data', (data: Buffer) => {
      this.eventEmitter.emit('minecraft.errors', data.toString());
    });
  }

  stop() {
    if (!this.process) return;
    this.state.status = ServerStatus.STOPPING;
    this.process.stdin.write('stop\n');
  }

  kill() {
    if (!this.process) return;
    this.process.kill('SIGKILL');
  }

  restart() {
    if (!this.process) return this.start();

    this.stop();

    this.process.once('close', () => {
      this.start();
    });
  }

  command(command: string) {
    if (!this.process) return;
    this.process.stdin.write(command + '\n');
  }

  async changeServerIP(serverIp: string) {
    await this.prisma.serverConfig.update({
      where: { id: 1 },
      data: { serverIp },
    });
    return { message: 'Server IP changed successfully!' };
  }

  async changeStartScript(startScript: string) {
    await this.prisma.serverConfig.update({
      where: { id: 1 },
      data: { startScript },
    });
    return { message: 'Start script changed successfully!' };
  }

  async getMinecraftRamUsage() {
    if (!this.process?.pid) return null;

    const stats = await pidusage(this.process.pid);

    return {
      ram: this.formatGB(stats.memory),
      cpu: stats.cpu,
    };
  }
  private getServerProperties() {
    const filePath = path.join(this.minecraftPath, 'server.properties');
    const file = fs.readFileSync(filePath, 'utf-8');

    const props: Record<string, string> = {};

    file.split('\n').forEach((line) => {
      const [key, value] = line.split('=');
      if (!key || !value) return;
      props[key.trim()] = value.trim();
    });

    return props;
  }
}
