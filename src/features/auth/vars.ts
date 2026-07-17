export const accessMaxAge = 60 * 15;
export const refreshMaxAge = 60 * 60 * 24 * 60;
export const accessTokenLabel = 'access-token';
export const refreshTokenLabel = 'refresh-token';
export const sessionIDLabel = 'session-ID';

export const redisKeys = {
    userSession: (userId: number) => `user-session:${userId}`,
    verificationCode: (email: string) => `verification-code:${email}`,
  };