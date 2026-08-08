import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';

import { type FastifyRequest, type FastifyReply } from 'fastify';
import { ConfigService } from '@nestjs/config';
import {
  accessMaxAge,
  accessTokenLabel,
  refreshMaxAge,
  refreshTokenLabel,
  sessionIDLabel,
} from './vars';
import {
  ForgotPassDto,
  ResetPassDto,
  SignInDto,
} from 'src/type & schema/schema/auth';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private config: ConfigService,
  ) {}

  private get jwtCookieOptions() {
    return this.config.get('jwt.cookieOptions');
  }

  @Post('sign-in')
  async signIn(
    @Body() body: SignInDto,
    @Res() rep: FastifyReply,
  ) {
    const { accessToken, refreshToken, sessionID, permissions, isAdmin } =
      await this.authService.signIn(body);

    rep.setCookie(accessTokenLabel, accessToken, {
      ...this.jwtCookieOptions,
      maxAge: accessMaxAge,
    });
    rep.setCookie(refreshTokenLabel, refreshToken, {
      ...this.jwtCookieOptions,
      maxAge: refreshMaxAge,
    });
    rep.setCookie(sessionIDLabel, sessionID, this.jwtCookieOptions);
    return rep.send({
      message: 'Signed in successfully!',
      permissions,
      isAdmin,
    });
  }

  @Get('sign-out')
  async signOut(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    const sessionID = req.cookies[sessionIDLabel];
    const refreshToken = req.cookies[refreshTokenLabel];
    if (refreshToken && sessionID) {
      await this.authService.signOut({ sessionID, refreshToken });

      rep.clearCookie(accessTokenLabel);
      rep.clearCookie(refreshTokenLabel);
      rep.clearCookie(sessionIDLabel);
      return rep.send({ message: 'Signed out successfully!' });
    }
    throw new BadRequestException('You are not signed in');
  }

  @Get('refresh')
  async refresh(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    const refreshToken = req.cookies[refreshTokenLabel];
    const sessionID = req.cookies[sessionIDLabel];

    if (!refreshToken)
      throw new BadRequestException('Refresh token is reqired!');
    if (!sessionID) throw new BadRequestException('SessionID is required!');

    const { accessToken, newRefreshToken } = await this.authService.refresh({
      refreshToken,
      sessionID,
    });

    rep.setCookie(accessTokenLabel, accessToken, {
      ...this.jwtCookieOptions,
      maxAge: accessMaxAge,
    });
    rep.setCookie(refreshTokenLabel, newRefreshToken, {
      ...this.jwtCookieOptions,
      maxAge: refreshMaxAge,
    });
    return rep.send({ message: 'Tokens refreshed successfully!' });
  }

  @Get('me')
  async me(@Req() req: FastifyRequest) {
    const token = req.cookies[accessTokenLabel];
    if (!token) throw new UnauthorizedException('You are not signed in');
    return this.authService.me(token);
  }

  @Post('forgot-pass')
  async forgotPass(@Body() body: ForgotPassDto) {
    return this.authService.forgotPass(body.email);
  }

  @Post('reset-pass')
  async resetPass(
    @Body() body: ResetPassDto,
    @Res({ passthrough: true }) rep: FastifyReply,
  ) {
    const result = await this.authService.resetPass(body);

    if (body.signIn) {
      rep.setCookie(accessTokenLabel, result?.accessToken!, {
        ...this.jwtCookieOptions,
        maxAge: accessMaxAge,
      });
      rep.setCookie(refreshTokenLabel, result?.refreshToken!, {
        ...this.jwtCookieOptions,
        maxAge: refreshMaxAge,
      });
      rep.setCookie(sessionIDLabel, result?.sessionID!, this.jwtCookieOptions);
      return rep.send({
        message: 'Signed in successfully!',
        permissions: result?.permissions,
        isAdmin: result?.isAdmin,
      });
    }
    return { message: 'Password changed successfully.' };
  }
}
