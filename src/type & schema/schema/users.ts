import z from 'zod';
import { emailSchema, passwordSchema, usernameSchema } from './auth';

export const addUserSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  permissions: z.array(z.string()).optional(),
  isAdmin: z.boolean().optional().default(false),
});
export const editUserSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema.optional(),
  permissions: z.array(z.string()).optional(),
  isAdmin: z.boolean().optional().default(false),
});

export type addUserDTO = z.infer<typeof addUserSchema>
export type editUserDTO = z.infer<typeof editUserSchema>