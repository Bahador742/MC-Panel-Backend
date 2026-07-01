import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createDirDTO,
  createFileDTO,
  deleteDTO,
  editFileDTO,
  renameDTO,
} from 'src/type & schema/schema/filemanager';
import { writeFile, mkdir, rm, rename, readdir } from 'fs/promises';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { createWriteStream } from 'fs';

@Injectable()
export class FilemanagerService {
  private readonly minecraftPath = join(process.cwd(), 'minecraft');

  async getAll(path: string) {
    const fullPath = join(this.minecraftPath, path);

    const entries = await readdir(fullPath, {
      withFileTypes: true,
    });

    return entries.map((entry) => ({
      name: entry.name,
      type: entry.isDirectory() ? 'directory' : 'file',
    }));
  }

  async createFile(data: createFileDTO) {
    try {
      const filePath = join(this.minecraftPath, data.path, data.filename);
      await writeFile(filePath, data.content ?? '', { flag: 'wx' });
      return { message: 'File created successfully!' };
    } catch (error: any) {
      if (error.code === 'EEXIST')
        throw new ConflictException('File already exists!');

      throw error;
    }
  }

  async createDir(data: createDirDTO) {
    try {
      const dirPath = join(this.minecraftPath, data.path, data.dirname);
      await mkdir(dirPath, {});
      return { message: 'Directory created successfully!' };
    } catch (error: any) {
      if (error.code === 'EEXIST')
        throw new ConflictException('Directory already exists!');

      throw error;
    }
  }

  async delete(data: deleteDTO) {
    try {
      await Promise.all(
        data.paths.map((p) => {
          if (p.startsWith('/') || p.startsWith('.') || p === '') {
            throw new BadRequestException('Invalid path');
          }

          return rm(join(this.minecraftPath, p), {
            recursive: true,
          });
        }),
      );
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File or Folder not found');
    }
  }

  async renameOrMove(data: renameDTO) {
    try {
      const oldPath = join(this.minecraftPath, data.path);
      const newPath = join(this.minecraftPath, data.newPath);

      await rename(oldPath, newPath);

      return {
        message: 'success',
      };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File or folder not found');

      throw error;
    }
  }

  async editFile(data: editFileDTO) {
    try {
      const filePath = join(this.minecraftPath, data.path);
      await writeFile(filePath, data.newContent ?? '', { flag: 'r+' });
      return { message: 'File edited successfully!' };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File not found');

      throw error;
    }
  }

  async upload(file: any, path: string) {
    const filePath = join(this.minecraftPath, path, file.filename);
    await pipeline(file.file, createWriteStream(filePath));
    return {
      message: 'File uploaded successfully!',
    };
  }
}
