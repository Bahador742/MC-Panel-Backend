import z from 'zod';

export const signInSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters!'),
  password: z.string().min(8, 'Password must be at least 8 characters!'),
});

export const forgotPassSchema = z.object({
  email: z.string('Email is required').email('Email format is wrong'),
});

export const resetPassSchema = z.object({
  newPass: z
    .string('New password is required')
    .min(8, 'Password must be at least 3 characters!'),
  code: z
    .string('Verification code is required!')
    .length(6, 'Verification code must be 6 characters long'),
});

export type signInDTO = z.infer<typeof signInSchema>;
export type forgotPassDTO = z.infer<typeof forgotPassSchema>;
