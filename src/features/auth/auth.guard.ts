import {
  Injectable,
  CanActivate,
  ExecutionContext,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Permission } from 'src/type & schema/types/user-permissions';

export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!permissions) return true;

    let accessToken: string;

    if (context.getType() === 'http') {
      const request = context.switchToHttp().getRequest();
      accessToken = request.cookies['access-token'];
    } else {
      const client = context.switchToWs().getClient();
      accessToken = client.handshake.auth.accessToken;
    }

    try {
      const payload = await this.jwt.verifyAsync(accessToken, {
        secret: this.config.get('jwt.accessToken').secret,
      });

      if (payload.isAdmin) return true;
      return permissions.some((p) => payload.permissions?.includes(p));
    } catch (error) {
      throw new UnauthorizedException('Invalid access token');
    }
  }
}
