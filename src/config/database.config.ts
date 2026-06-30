import { registerAs } from '@nestjs/config';

export default registerAs('db', () => {
  const postgresql = process.env.DATABASE_URL;
  const redis = process.env.REDIS_URL;
  if (!postgresql || !redis)
    throw new Error(
      'Env variables for Postgresql and Redis are not set. DATABASE_URL & REDIS_URL',
    );

  return {
    postgresql,
    redis
  };
});
