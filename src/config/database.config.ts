import { registerAs } from '@nestjs/config';

export default registerAs('db', () => {
  const postgresql =
    process.env.NODE_ENV === 'dev'
      ? process.env.DATABASE_URL
      : process.env.DATABASE_TEST_URL;
  const redis =
    process.env.NODE_ENV === 'dev'
      ? process.env.REDIS_URL
      : process.env.REDIS_TEST_URL;

  if (!postgresql || !redis)
    throw new Error(
      'Env variables for Postgresql and Redis are not set. DATABASE_URL & REDIS_URL',
    );

  return {
    postgresql,
    redis,
  };
});
