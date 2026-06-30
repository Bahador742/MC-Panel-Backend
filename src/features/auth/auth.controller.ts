import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UsePipes,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  forgotPassSchema,
  resetPassSchema,
  signInSchema,
  type signInDTO,
} from 'src/type & schema/schema/auth';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation';
import { type FastifyRequest, type FastifyReply } from 'fastify';
import { ConfigService } from '@nestjs/config';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private config: ConfigService,
  ) {}

  private readonly accessMaxAge = 60 * 15;
  private readonly refreshMaxAge = 60 * 60 * 24 * 60;

  @Post('sign-in')
  @UsePipes(new ZodValidationPipe(signInSchema))
  async signIn(
    @Body() body: signInDTO,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) rep: FastifyReply,
  ) {
    const cantSignIn = req.cookies['session-ID'];
    if (cantSignIn) throw new BadRequestException('You are already signed in!');

    const { accessToken, refreshToken, sessionID } =
      await this.authService.signIn(body);
    rep.setCookie('access-token', accessToken, {
      ...this.config.get('jwt.cookieOptions'),
      maxAge: this.accessMaxAge,
    });
    rep.setCookie('refresh-token', refreshToken, {
      ...this.config.get('jwt.cookieOptions'),
      maxAge: this.refreshMaxAge,
    });
    rep.setCookie(
      'session-ID',
      sessionID,
      this.config.get('jwt.cookieOptions'),
    );
    return { message: 'Signed in successfully!' };
  }

  @Get('sign-out')
  async signOut(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    const sessionID = req.cookies['session-ID'];
    const refreshToken = req.cookies['refresh-token'];
    if (refreshToken && sessionID) {
      await this.authService.signOut({ refreshToken, sessionID });
      rep.clearCookie('access-token');
      rep.clearCookie('refresh-token');
      rep.clearCookie('session-ID');
      return rep.send({ message: 'Signed out successfully!' });
    }
    throw new BadRequestException('You are not signed in');
  }

  @Get('refresh')
  async refresh(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    const refreshToken = req.cookies['refresh-token'];
    const sessionID = req.cookies['session-ID'];
    const { accessToken, newRefreshToken } = await this.authService.refresh({
      refreshToken,
      sessionID,
    });
    rep.setCookie('access-token', accessToken, {
      ...this.config.get('jwt.cookieOptions'),
      maxAge: this.accessMaxAge,
    });
    rep.setCookie('refresh-token', newRefreshToken, {
      ...this.config.get('jwt.cookieOptions'),
      maxAge: this.refreshMaxAge,
    });
    return rep.send({ message: 'Tokens refreshed successfully!' });
  }

  @Post('forgot-pass')
  @UsePipes(new ZodValidationPipe(forgotPassSchema))
  async forgotPass(@Body() body: { email: string }) {
    return this.authService.forgotPass(body.email);
  }

  @Post('reset-pass')
  @UsePipes(new ZodValidationPipe(resetPassSchema))
  async resetPass(
    @Req() req: FastifyRequest,
    @Body() body: { newPass: string; code: string },
  ) {
    const accessToken = req.cookies['access-token'];
    if (!accessToken) throw new UnauthorizedException('You must be signed in');
    const { code, newPass } = body;

    return this.authService.resetPass({ code, accessToken, newPass });
  }
}
