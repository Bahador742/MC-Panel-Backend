import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import path, { join } from 'path';
import { PrismaService } from 'src/services/prisma/prisma.service';
import pidusage from 'pidusage';
import fs from 'fs/promises';
import formatGB from 'src/utils/format-gb';
import { AddQuickActionDto } from 'src/type & schema/schema/users';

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

  private state: ServerState = {
    status: ServerStatus.OFFLINE,
    playersOnline: new Set<string>(),
  };

  async getRamUsage(): Promise<any> {
    if (this.process) {
      const x = await pidusage(this.process?.pid!);
      return x;
    }
  }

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
      this.eventEmitter.emit('minecraft.stats', this.state);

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
      ram: formatGB(stats.memory),
      cpu: stats.cpu,
    };
  }

  async getServerProperties() {
    const filePath = path.join(this.minecraftPath, 'server.properties');
    const file = await fs.readFile(filePath, 'utf-8');

    const props: { key: string; value: string }[] = [];

    file.split('\n').forEach((line) => {
      line = line.trim();

      if (!line || line.startsWith('#')) return;

      const separatorIndex = line.indexOf('=');
      if (separatorIndex === -1) return;

      const key = line.substring(0, separatorIndex).trim();
      const value = line.substring(separatorIndex + 1).trim();

      props.push({
        key,
        value,
      });
    });

    return props;
  }

  async getServerIP() {
    const serverConfig = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });
    return { serverIP: serverConfig?.serverIp };
  }

  async getServerStartScript() {
    const serverConfig = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });
    return { serverIP: serverConfig?.startScript };
  }

  async addQuickAction(data: AddQuickActionDto) {
    await this.prisma.quickAction.create({
      data,
    });
    return { message: 'Quick action added successfully!' };
  }

  async deleteQuickAction(id: number) {
    await this.prisma.quickAction.delete({
      where: { id: Number(id) },
    });
    return { message: 'Quick action deleted successfully!' };
  }

  async getQuickActions(userId: number) {
    const quickActions = await this.prisma.quickAction.findMany({
      where: { userId },
    });
    return { quickActions, message: 'Quick action added successfully!' };
  }
}
