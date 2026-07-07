import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import genHash from 'src/utils/gen-hash';

@Injectable()
export class AppInitializerService {
  private readonly logger = new Logger(AppInitializerService.name);
  
  constructor(private prisma: PrismaService) {}

  async initialize() {
    await this.createFolders();
    await this.checkEnvironment();
    await this.seedDatabase();
  }

  private async createFolders() {
    await mkdir(join(process.cwd(), 'minecraft'), {
      recursive: true,
    });
  }

  private async checkEnvironment() {
    const frontendUrl = process.env.FRONTEND_URL;
    const nodeEnv = process.env.NODE_ENV;
    if (!nodeEnv)
      this.logger.warn(
        'Env variable for nodejs environment is not set, some functionalities such as jwt cookie options rely on it. NODE_ENV',
      );

    if (!frontendUrl)
      this.logger.warn(
        'Env variable for frontend url is not set, some functionalities rely on it. FRONTEND_URL',
      );
  }

  private async seedDatabase() {
    const [usersCount, serverConfigCount] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.serverConfig.count(),
    ]);

    if (serverConfigCount === 0) {
      await this.prisma.serverConfig.create({
        data: {
          serverIp: '127.0.0.1',
          startScript: '',
        },
      });
    }

    if (usersCount === 0) {
      const password = await genHash('12344321', 12);
      await this.prisma.user.create({
        data: {
          username: 'bahador',
          email: 'bahadorbaniahmad742@gmail.com',
          password,
          isAdmin: true,
        },
      });
      this.logger.verbose('Created admin with default values.');
    }
  }
}
