import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const createFileSchema = z.object({
  filename: z.string('Filename is required'),
  content: z.string().optional(),
  path: z.string('Path is required'),
});

export const createDirSchema = z.object({
  dirname: z.string('Directory name is required'),
  path: z.string('Path is required'),
});

export const deleteSchema = z.object({
  paths: z.array(z.string(), 'Paths are required'),
});

export const renameSchema = z.object({
  paths: z.array(
    z.object({
      path: z.string('Path is required'),
      newPath: z.string('New path is required'),
    }),
  ),
});

export const editFileSchema = z.object({
  path: z.string('Path is required'),
  newContent: z.string('New content is required'),
});

export const uploadFileSchema = z.object({
  path: z.string('Path is required'),
});

export const wgetSchema = z.object({
  url: z.string('URL is required').url('Invalid URL'),
  path: z.string('Path is required'),
  filename: z.string('Filename is required'),
});

export class CreateFileDto extends createZodDto(createFileSchema) {}

export class CreateDirDto extends createZodDto(createDirSchema) {}

export class DeleteDto extends createZodDto(deleteSchema) {}

export class RenameDto extends createZodDto(renameSchema) {}

export class EditFileDto extends createZodDto(editFileSchema) {}

export class UploadFileDto extends createZodDto(uploadFileSchema) {}

export class WgetDto extends createZodDto(wgetSchema) {}
