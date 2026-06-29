import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RedisClientType } from '@redis/client';
import { createClient } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  public client: RedisClientType;
  constructor() {
    this.client = createClient({
      url: process.env.REDIS_URL,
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
