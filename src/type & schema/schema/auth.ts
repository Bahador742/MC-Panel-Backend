import z from 'zod';

export const passwordSchema = z
  .string('Password is required')
  .min(8, 'Password must be at least 8 characters!');

export const emailSchema = z
  .string('Email is required')
  .email('Email format is wrong');

export const usernameSchema = z
  .string("Username is required")
  .min(3, 'Username must be at least 3 characters!');

export const signInSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
});

export const forgotPassSchema = z.object({
  email: emailSchema,
});

export const resetPassSchema = z.object({
  username: usernameSchema,
  newPass: passwordSchema,
  code: z
    .string('Verification code is required!')
    .length(6, 'Verification code must be 6 characters long'),
  signIn: z.boolean().optional(),
});

export type signInDTO = z.infer<typeof signInSchema>;
export type forgotPassDTO = z.infer<typeof forgotPassSchema>;
export type resetPassDTO = z.infer<typeof resetPassSchema>;
