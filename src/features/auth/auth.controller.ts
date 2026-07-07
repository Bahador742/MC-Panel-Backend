import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UsePipes,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  type forgotPassDTO,
  forgotPassSchema,
  resetPassSchema,
  signInSchema,
  type signInDTO,
  type resetPassDTO,
} from 'src/type & schema/schema/auth';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation';
import { type FastifyRequest, type FastifyReply } from 'fastify';
import { ConfigService } from '@nestjs/config';

@Controller('auth')
export class AuthController {
  private readonly accessTokenLabel = 'access-token';
  private readonly refreshTokenLabel = 'refresh-token';
  private readonly sessionIDLabel = 'session-ID';
  private readonly accessMaxAge = 60 * 15;
  private readonly refreshMaxAge = 60 * 60 * 24 * 60;

  constructor(
    private authService: AuthService,
    private config: ConfigService,
  ) {}

  private get jwtCookieOptions() {
    return this.config.get('jwt.cookieOptions');
  }

  @Post('sign-in')
  @UsePipes(new ZodValidationPipe(signInSchema))
  async signIn(
    @Body() body: signInDTO,
    @Req() req: FastifyRequest,
    @Res() rep: FastifyReply,
  ) {
    const cantSignIn = req.cookies[this.sessionIDLabel];
    if (cantSignIn) throw new BadRequestException('You are already signed in!');

    const { accessToken, refreshToken, sessionID } =
      await this.authService.signIn(body);

    rep.setCookie(this.accessTokenLabel, accessToken, {
      ...this.jwtCookieOptions,
      maxAge: this.accessMaxAge,
    });
    rep.setCookie(this.refreshTokenLabel, refreshToken, {
      ...this.jwtCookieOptions,
      maxAge: this.refreshMaxAge,
    });
    rep.setCookie(this.sessionIDLabel, sessionID, this.jwtCookieOptions);
    return rep.send({ message: 'Signed in successfully!' });
  }

  @Get('sign-out')
  async signOut(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    return this.authService.signOut({ req, rep });
  }

  @Get('refresh')
  async refresh(@Req() req: FastifyRequest, @Res() rep: FastifyReply) {
    return this.authService.refresh({
      req,
      rep,
    });
  }

  @Post('forgot-pass')
  @UsePipes(new ZodValidationPipe(forgotPassSchema))
  async forgotPass(@Body() body: forgotPassDTO) {
    return this.authService.forgotPass(body.email);
  }

  @Post('reset-pass')
  @UsePipes(new ZodValidationPipe(resetPassSchema))
  async resetPass(
    @Body() body: resetPassDTO,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) rep: FastifyReply,
  ) {
    return this.authService.resetPass({ data: body, req, rep });
  }
}
