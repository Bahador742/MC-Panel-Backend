import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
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
  playersOnline: string[];
}

@Injectable()
export class MinecraftService implements OnModuleDestroy {
  private readonly logger = new Logger(MinecraftService.name);

  private readonly minecraftPath = join(process.cwd(), 'minecraft');

  private process?: ChildProcessWithoutNullStreams;

  private state: ServerState = {
    status: ServerStatus.OFFLINE,
    playersOnline: [],
  };
  private logs: string[] = [];

  private errors: string[] = [];

  private readonly maxLogs = 500;

  private operation?: Promise<void>;

  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly prisma: PrismaService,
  ) {}

  getState(): ServerState {
    return {
      status: this.state.status,
      playersOnline: [...this.state.playersOnline],
    };
  }

  getLogs(): string[] {
    return [...this.logs];
  }

  getErrors(): string[] {
    return [...this.errors];
  }

  private emitState() {
    this.eventEmitter.emit('minecraft.stats', this.getState());
  }

  private addLog(log: string) {
    if (!log) return;

    this.logs.push(log);

    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    this.eventEmitter.emit('minecraft.logs', log);
  }

  private addError(error: string) {
    if (!error) return;

    this.errors.push(error);

    if (this.errors.length > this.maxLogs) {
      this.errors = this.errors.slice(-this.maxLogs);
    }

    this.eventEmitter.emit('minecraft.errors', error);
  }

  private setStatus(status: ServerStatus) {
    if (this.state.status === status) return;

    this.state.status = status;

    this.emitState();
  }

  private handleMinecraftOutput(chunk: string) {
    const lines = chunk.replace(/\r/g, '').split('\n').filter(Boolean);

    for (const line of lines) {
      this.addLog(line);

      if (line.includes('Done (')) {
        this.setStatus(ServerStatus.ONLINE);
      }

      const joinMatch = line.match(/:\s*(.+?) joined the game/);

      if (joinMatch) {
        const player = joinMatch[1].trim();

        if (!this.state.playersOnline.includes(player)) {
          this.state.playersOnline.push(player);
          this.emitState();
        }
      }

      const leaveMatch = line.match(/:\s*(.+?) left the game/);

      if (leaveMatch) {
        const player = leaveMatch[1].trim();

        const index = this.state.playersOnline.indexOf(player);

        if (index !== -1) {
          this.state.playersOnline.splice(index, 1);
          this.emitState();
        }
      }
    }
  }

  private attachProcessListeners(process: ChildProcessWithoutNullStreams) {
    process.stdout.on('data', (data: Buffer) => {
      this.handleMinecraftOutput(data.toString());
    });

    process.stderr.on('data', (data: Buffer) => {
      this.addError(data.toString());
    });

    process.on('error', (error) => {
      this.logger.error(`Minecraft process error: ${error.message}`);

      this.addError(error.message);

      this.process = undefined;

      this.state.status = ServerStatus.CRASHED;
      this.state.playersOnline = [];

      this.emitState();
    });

    process.on('close', (code, signal) => {
      if (this.process !== process) {
        return;
      }

      this.process = undefined;

      this.state.playersOnline = [];

      if (this.state.status === ServerStatus.STOPPING) {
        this.state.status = ServerStatus.OFFLINE;
      } else {
        this.state.status = ServerStatus.CRASHED;

        this.addError(
          `Minecraft process exited unexpectedly. code=${code}, signal=${signal}`,
        );
      }

      this.emitState();

      this.logger.log(
        `Minecraft process closed. code=${code}, signal=${signal}`,
      );
    });
  }

  private async waitForProcessExit(
    process: ChildProcessWithoutNullStreams,
    timeout = 10_000,
  ): Promise<void> {
    if (process.exitCode !== null) {
      return;
    }

    await new Promise<void>((resolve) => {
      let finished = false;

      const cleanup = () => {
        process.removeListener('close', onClose);
        clearTimeout(timer);
      };

      const finish = () => {
        if (finished) return;

        finished = true;
        cleanup();
        resolve();
      };

      const onClose = () => {
        finish();
      };

      const timer = setTimeout(() => {
        finish();
      }, timeout);

      process.once('close', onClose);
    });
  }

  async start() {
    if (this.operation) {
      await this.operation;
    }

    if (this.process) {
      return this.getState();
    }

    this.operation = this.performStart();

    try {
      await this.operation;
      return this.getState();
    } finally {
      this.operation = undefined;
    }
  }

  private async performStart() {
    const serverConf = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });

    if (!serverConf?.startScript) {
      throw new Error('Minecraft start script is not configured.');
    }

    this.state = {
      status: ServerStatus.STARTING,
      playersOnline: [],
    };

    this.emitState();

    this.logger.log(
      `Starting Minecraft server with: ${serverConf.startScript}`,
    );

    const child = spawn(serverConf.startScript, {
      cwd: this.minecraftPath,
      shell: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    this.process = child;

    this.attachProcessListeners(child);

    await new Promise<void>((resolve) => {
      if (child.pid) {
        resolve();
        return;
      }

      child.once('spawn', () => resolve());

      child.once('error', () => resolve());
    });
  }

  async stop() {
    if (!this.process) {
      this.state.status = ServerStatus.OFFLINE;
      this.state.playersOnline = [];
      this.emitState();

      return this.getState();
    }

    const process = this.process;

    this.state.status = ServerStatus.STOPPING;
    this.emitState();

    try {
      if (process.stdin.writable) {
        process.stdin.write('stop\n');
      }
    } catch (error) {
      this.logger.error(`Failed to send stop command: ${error}`);

      this.addError(`Failed to send stop command: ${String(error)}`);
    }

    await this.waitForProcessExit(process, 10_000);

    if (this.process === process) {
      this.logger.warn('Minecraft did not stop gracefully. Killing process.');

      try {
        process.kill('SIGKILL');
      } catch (error) {
        this.logger.error(`Failed to kill Minecraft process: ${error}`);
      }

      await this.waitForProcessExit(process, 2_000);
    }

    return this.getState();
  }

  async kill() {
    if (!this.process) {
      this.state.status = ServerStatus.OFFLINE;
      this.state.playersOnline = [];
      this.emitState();

      return this.getState();
    }

    const process = this.process;

    try {
      process.kill('SIGKILL');
    } catch (error) {
      this.logger.error(`Failed to kill Minecraft process: ${error}`);

      this.addError(`Failed to kill Minecraft process: ${String(error)}`);
    }

    await this.waitForProcessExit(process, 2_000);

    if (this.process === process) {
      this.process = undefined;
      this.state.status = ServerStatus.OFFLINE;
      this.state.playersOnline = [];
      this.emitState();
    }

    return this.getState();
  }

  async restart() {
    if (this.operation) {
      await this.operation;
    }

    this.operation = this.performRestart();

    try {
      await this.operation;
      return this.getState();
    } finally {
      this.operation = undefined;
    }
  }

  private async performRestart() {
    if (this.process) {
      await this.stop();
    }

    await this.start();
  }

  command(command: string) {
    if (!this.process) {
      throw new Error('Minecraft server is not running.');
    }

    if (!command.trim()) {
      return;
    }

    if (!this.process.stdin.writable) {
      throw new Error('Minecraft process stdin is not writable.');
    }

    this.process.stdin.write(`${command}\n`);
  }

  async getMinecraftRamUsage() {
    if (!this.process?.pid) {
      return null;
    }

    try {
      const stats = await pidusage(this.process.pid);

      return {
        ram: formatGB(stats.memory),
        cpu: stats.cpu,
      };
    } catch (error) {
      if (!this.process) {
        return null;
      }

      this.logger.warn(
        `Failed to read Minecraft process usage: ${String(error)}`,
      );

      return null;
    }
  }

  async changeServerIP(serverIp: string) {
    await this.prisma.serverConfig.update({
      where: { id: 1 },
      data: { serverIp },
    });

    return {
      message: 'Server IP changed successfully!',
    };
  }

  async changeStartScript(startScript: string) {
    await this.prisma.serverConfig.update({
      where: { id: 1 },
      data: { startScript },
    });

    return {
      message: 'Start script changed successfully!',
    };
  }

  async getServerIP() {
    const serverConfig = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });

    return {
      serverIP: serverConfig?.serverIp,
    };
  }

  async getServerStartScript() {
    const serverConfig = await this.prisma.serverConfig.findUnique({
      where: { id: 1 },
    });

    return {
      startScript: serverConfig?.startScript,
    };
  }

  async getServerProperties() {
    const filePath = path.join(this.minecraftPath, 'server.properties');

    const file = await fs.readFile(filePath, 'utf-8');

    const props: {
      key: string;
      value: string;
    }[] = [];

    file.split('\n').forEach((line) => {
      line = line.trim();

      if (!line || line.startsWith('#')) {
        return;
      }

      const separatorIndex = line.indexOf('=');

      if (separatorIndex === -1) {
        return;
      }

      const key = line.substring(0, separatorIndex).trim();

      const value = line.substring(separatorIndex + 1).trim();

      props.push({
        key,
        value,
      });
    });

    return props;
  }
  async addQuickAction(data: AddQuickActionDto) {
    await this.prisma.quickAction.create({
      data,
    });

    return {
      message: 'Quick action added successfully!',
    };
  }

  async deleteQuickAction(id: number) {
    await this.prisma.quickAction.delete({
      where: {
        id: Number(id),
      },
    });

    return {
      message: 'Quick action deleted successfully!',
    };
  }

  async getQuickActions(userId: string) {
    return this.prisma.quickAction.findMany({
      where: {
        userId: Number(userId),
      },
    });
  }

  async onModuleDestroy() {
    if (this.process) {
      try {
        await this.stop();
      } catch (error) {
        this.logger.error(
          `Failed to stop Minecraft during shutdown: ${String(error)}`,
        );
      }
    }
  }
}
