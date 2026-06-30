import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  public client: RedisClientType;
  constructor(private config: ConfigService) {
    this.client = createClient({
      url: this.config.get('db.redis'),
    });
    this.client.on('error', (err) => {
      console.log('Redis Error', err);
    });
  }

  async onModuleInit() {
    await this.client.connect();
    console.log('redis is ready!');
  }
  async onModuleDestroy() {
    await this.client.quit();
  }
}
