import { Module } from '@nestjs/common';
import { AuthModule } from './features/auth/auth.module';
import { PrismaModule } from './services/prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import jwt from './config/jwt.config';
import mailerConfig from './config/mailer.config';
import databaseConfig from './config/database.config';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './features/auth/auth.guard';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from './features/users/users.module';
import { FilemanagerModule } from './features/filemanager/filemanager.module';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    FilemanagerModule,
    PrismaModule,
    JwtModule.register({
      global: true,
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [jwt, mailerConfig, databaseConfig],
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
