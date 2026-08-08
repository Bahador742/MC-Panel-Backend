import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  writeFile,
  mkdir,
  rm,
  rename,
  readdir,
  stat,
  readFile,
} from 'fs/promises';
import { basename, dirname, extname, join, resolve } from 'path';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream, Stats } from 'fs';
import { FastifyReply } from 'fastify';
import axios from 'axios';
const { ZipArchive } = require('archiver');
import unzipper from 'unzipper';
import {
  CreateDirDto,
  CreateFileDto,
  DeleteDto,
  EditFileDto,
  RenameDto,
  WgetDto,
} from 'src/type & schema/schema/filemanager';

@Injectable()
export class FilemanagerService {
  public readonly minecraftPath = join(process.cwd(), 'minecraft');

  checkPath(path: string) {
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
      if (error.code === 'ENOENT') throw new NotFoundException();

      throw error;
    }
  }

  async getFileContent(path: string) {
    const filePath = this.checkPath(path);
    let fileStat: Stats;

    try {
      fileStat = await stat(filePath);
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new NotFoundException('File not found');
      }

      throw err;
    }

    if (fileStat.isDirectory()) {
      throw new BadRequestException('Path is a directory, not a file');
    }
    const fileContent = await readFile(filePath, 'utf-8');
    return { fileContent, message: 'File content retrieved successfully!' };
  }

  async createFile(data: CreateFileDto) {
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

  async createDir(data: CreateDirDto) {
    try {
      const dirPath = this.checkPath(join(data.path, data.dirname));

      await mkdir(dirPath);
      return { message: 'Directory created successfully!' };
    } catch (error: any) {
      if (error.code === 'EEXIST')
        throw new ConflictException('Directory already exists!');

      throw error;
    }
  }

  async delete(data: DeleteDto) {
    try {
      await Promise.all(
        data.paths.map((p) => {
          const path = this.checkPath(p);

          return rm(path, {
            recursive: true,
          });
        }),
      );
      return { message: 'Files deleted successfully!' };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File or Folder not found');

      throw error;
    }
  }

  async renameOrMove(data: RenameDto) {
    try {
      await Promise.all(
        data.paths.map((i) => {
          const oldPath = this.checkPath(i.path);
          const newPath = this.checkPath(i.newPath);

          return rename(oldPath, newPath);
        }),
      );

      return {
        message: 'success',
      };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File or folder not found');

      throw error;
    }
  }

  async editFile(data: EditFileDto) {
    try {
      const filePath = this.checkPath(join(data.path));
      await writeFile(filePath, data.newContent, { flag: 'w' });
      return { message: 'File edited successfully!' };
    } catch (error: any) {
      if (error.code === 'ENOENT')
        throw new NotFoundException('File not found');

      throw error;
    }
  }

  async compress(path: string) {
    const dirPath = this.checkPath(path);

    const dirStat = await stat(dirPath).catch((err: any) => {
      if (err.code === 'ENOENT') {
        throw new NotFoundException('Directory not found');
      }
      throw err;
    });

    if (dirStat.isFile()) {
      throw new BadRequestException('Path is a File, not a directory');
    }

    const zipPath = `${dirPath}.zip`;
    const output = createWriteStream(zipPath);
    const archive = new ZipArchive('zip', { zlib: { level: 9 } });

    archive.on('error', (err: any) => {
      throw err;
    });

    archive.pipe(output);
    archive.directory(dirPath, basename(dirPath));

    await new Promise<void>((resolve, reject) => {
      output.on('close', resolve);
      output.on('error', reject);
      archive.on('error', reject);
      archive.finalize();
    });

    return { message: 'Directory Compressed Successfully!' };
  }

  async decompress(path: string) {
    const zipPath = this.checkPath(path);

    let zipStat: Stats;

    try {
      zipStat = await stat(zipPath);
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new NotFoundException('Zip not found');
      }

      throw err;
    }

    if (!zipStat.isFile() || extname(zipPath) !== '.zip')
      throw new BadRequestException('Path is not a zip');

    const outputPath = join(dirname(zipPath), basename(zipPath, '.zip'));
    const input = createReadStream(zipPath);

    const extractor = unzipper.Extract({
      path: outputPath,
    });

    input.pipe(extractor);
    await new Promise<void>((resolve, reject) => {
      extractor.on('close', resolve);
      extractor.on('error', reject);
    });

    return {
      message: 'Decompressed successfully!',
    };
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
    let fileStat: Stats;

    try {
      fileStat = await stat(filePath);
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new NotFoundException('File not found');
      }

      throw err;
    }

    if (fileStat.isDirectory()) {
      throw new BadRequestException('Path is a directory, not a file');
    }

    const filename = filePath.split('/').pop();

    rep.header('Content-Type', 'application/octet-stream');
    rep.header('Content-Disposition', `attachment; filename="${filename}"`);
    rep.header('Content-Length', fileStat.size);

    return rep.send(createReadStream(filePath));
  }

  async wget(data: WgetDto) {
    const filePath = this.checkPath(join(data.path, data.filename));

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
