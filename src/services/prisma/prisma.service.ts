import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(private config: ConfigService) {
    const adapter = new PrismaPg({
      connectionString: config.get('db.postgresql'),
    });

    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.verbose('Prisma is ready !');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
