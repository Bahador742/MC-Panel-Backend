import { registerAs } from '@nestjs/config';

export default registerAs('mailer', () => {
  const mailerUser = process.env.MAILER_USER;
  const mailerPass = process.env.MAILER_PASS;
  if (!mailerPass || !mailerUser)
    throw new Error(
      'Env variables for Mailer are not set. MAILER_USER & MAILER_PASS',
    );

  return {
    mailerUser,
    mailerPass,
  };
});
