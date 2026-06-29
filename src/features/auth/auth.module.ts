import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { RedisModule } from 'src/services/redis/redis.module';
import { MailerModule } from 'src/services/mailer/mailer.module';

@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      global: true,
    }),
    RedisModule,
    MailerModule
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
