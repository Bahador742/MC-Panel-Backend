import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  public client: RedisClientType;

  constructor(private config: ConfigService) {
    this.client = createClient({
      url: this.config.get('db.redis'),
    });
    this.client.on('error', (err) => {
      this.logger.error('Redis service error :', err);
    });
  }

  async onModuleInit() {
    await this.client.connect();
    this.logger.verbose('Redis is ready!');
  }

  async onModuleDestroy() {
    await this.client.quit();
  }
}
