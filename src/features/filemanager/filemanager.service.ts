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
  wgetDTO,
} from 'src/type & schema/schema/filemanager';
import { writeFile, mkdir, rm, rename, readdir } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream, existsSync, statSync } from 'fs';
import { FastifyReply } from 'fastify';
import axios from 'axios';

@Injectable()
export class FilemanagerService {
  private readonly minecraftPath = join(process.cwd(), 'minecraft');

  private checkPath(path: string) {
    const base = resolve(this.minecraftPath);
    const filePath = resolve(base, path);

    if (!filePath.startsWith(base) || path === '') {
      throw new BadRequestException('Invalid path');
    }

    return filePath;
  }

  async getAll(path: string) {
    try {
      const fullPath = this.checkPath(path);

      const entries = await readdir(fullPath, {
        withFileTypes: true,
      });

      return entries.map((entry) => ({
        name: entry.name,
        type: entry.isDirectory() ? 'directory' : 'file',
      }));
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException();
    }
  }

  async createFile(data: createFileDTO) {
    try {
      const filePath = this.checkPath(join(data.path, data.filename));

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
      const dirPath = this.checkPath(join(data.path, data.dirname));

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
          const filePath = this.checkPath(p);

          return rm(filePath, {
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
      const filePath = this.checkPath(join(data.path));
      await writeFile(filePath, data.newContent ?? '', { flag: 'r+' });
      return { message: 'File edited successfully!' };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File not found');

      throw error;
    }
  }

  async upload(file: any, path: string) {
    const filePath = this.checkPath(join(path, file.filename));

    await pipeline(file.file, createWriteStream(filePath));
    return {
      message: 'File uploaded successfully!',
    };
  }

  async download(path: string, rep: FastifyReply) {
    const filePath = this.checkPath(path);

    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      throw new BadRequestException('Path is a directory, not a file');
    }

    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }

    const filename = filePath.split('/').pop();

    rep.header('Content-Type', 'application/octet-stream');
    rep.header('Content-Disposition', `attachment; filename="${filename}"`);
    rep.header('Content-Length', stat.size);

    const stream = createReadStream(filePath);
    return rep.send(stream);
  }

  async wget(data: wgetDTO) {
    const filePath = this.checkPath(data.path);

    await mkdir(dirname(filePath), { recursive: true });

    const response = await axios.get(data.url, {
      responseType: 'stream',
    });

    await pipeline(response.data, createWriteStream(filePath));

    return {
      message: 'WGET successful',
    };
  }
}
