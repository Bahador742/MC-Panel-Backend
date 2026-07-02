import z from 'zod';

export const createFileSchema = z.object({
  filename: z.string('File name is required'),
  content: z.string().optional(),
  path: z.string('Path is required'),
});

export const createDirSchema = z.object({
  dirname: z.string('Directory name is required'),
  path: z.string('Path is required'),
});

export const deleteSchema = z.object({
  paths: z.array(z.string("paths is required")),
});

export const renameSchema = z.object({
  path: z.string('Path is required'),
  newPath: z.string('newName is required'),
});

export const editFileSchema = z.object({
  path: z.string('Path is required'),
  newContent: z.string('newContent is required'),
});

export const uploadFileSchema = z.object({
  path: z.string('Path is required'),
});

export const wgetSchema = z.object({
  url: z.string().url(),
  path: z.string(),
});


export type createFileDTO = z.infer<typeof createFileSchema>;
export type createDirDTO = z.infer<typeof createDirSchema>;
export type deleteDTO = z.infer<typeof deleteSchema>;
export type renameDTO = z.infer<typeof renameSchema>;
export type editFileDTO = z.infer<typeof editFileSchema>;
export type wgetDTO = z.infer<typeof wgetSchema>;
