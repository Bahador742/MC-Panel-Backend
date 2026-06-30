import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => {
  const accessTokenSecret = process.env.ACCESS_SECRET;
  const refreshTokenSecret = process.env.REFRESH_SECRET;
  if (!accessTokenSecret || !refreshTokenSecret)
    throw new Error(
      'Env variables for JWT are not set. ACCESS_SECRET & RERESH_SECRET',
    );

  return {
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'dev' ? false : true,
      sameSite: 'lax',
      path: '/',
    },
    accessToken: {
      secret: accessTokenSecret,
      expiresIn: '15m',
    },
    refreshToken: {
      secret: refreshTokenSecret,
      expiresIn: '60d',
    },
  };
});
