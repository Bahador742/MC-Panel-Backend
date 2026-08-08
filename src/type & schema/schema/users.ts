import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

import {
  emailSchema,
  passwordSchema,
  usernameSchema,
} from './auth';

export const addUserSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  permissions: z.array(z.string()).optional(),
  isAdmin: z.boolean().optional().default(false),
});

export const editUserSchema = z.object({
  id: z.number(),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema.optional(),
  permissions: z.array(z.string()).optional(),
  isAdmin: z.boolean().optional().default(false),
});

export const addQuickActionSchema = z.object({
  name: z
    .string('Quick action name is required')
    .min(1, 'Must be at least 1 character'),

  command: z
    .string('Quick action command is required')
    .min(1, 'Must be at least 1 character'),

  userId: z.number('User ID is required'),
});

export class AddUserDto extends createZodDto(addUserSchema) {}

export class EditUserDto extends createZodDto(editUserSchema) {}

export class AddQuickActionDto extends createZodDto(addQuickActionSchema) {}