import { Body, Controller, Post, Res, UsePipes } from '@nestjs/common';
import { AuthService } from './auth.service';
import { signInSchema, type signInDTO } from 'src/type & schema/schema/auth';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation';
import { type FastifyReply } from 'fastify';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('sign-in')
  @UsePipes(new ZodValidationPipe(signInSchema))
  async signIn(
    @Body() body: signInDTO,
    @Res({ passthrough: true }) rep: FastifyReply,
  ) {
    const { accessToken, refreshToken } = await this.authService.signIn(body);
    rep.setCookie('access-token', accessToken, {
      maxAge: 60 * 15,
      httpOnly: true,
    });
    rep.setCookie('refresh-token', refreshToken, {
      maxAge: 60 * 60 * 24 * 60,
      httpOnly: true,
    });
    return { message: 'Signed in successfully!' };
  }

  @Post('sign-out')
  async signOut() {}

  @Post('refresh')
  async refresh() {}
}
