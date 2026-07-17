import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { FilemanagerService } from '../filemanager.service';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { readdir, rm, mkdir, writeFile, rename, stat } from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import axios from 'axios';
import archiver from 'archiver';
import unzipper from 'unzipper';

vi.mock('axios');
vi.mock('fs/promises', () => ({
  readdir: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  rm: vi.fn(),
  stat: vi.fn(),
  rename: vi.fn(),
}));
vi.mock('archiver', () => ({
  default: vi.fn(),
}));
vi.mock('unzipper', () => ({
  default: {
    Extract: vi.fn(),
  },
}));
vi.mock('stream/promises', () => ({
  pipeline: vi.fn(),
}));

vi.mock('fs', () => ({
  createWriteStream: vi.fn(),
  createReadStream: vi.fn(),
  mkdir: vi.fn(),
}));

describe('filemanagerService', () => {
  let service: FilemanagerService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [FilemanagerService],
    }).compile();

    service = module.get(FilemanagerService);
    vi.resetAllMocks();
  });

  describe('checkPath', () => {
    it('Should reject empty path', () => {
      expect(() => service.checkPath('')).toThrow(BadRequestException);
    });

    it('Should reject path traversal', () => {
      expect(() => service.checkPath('../etc/passwd')).toThrow(
        BadRequestException,
      );
    });

    it('Should return an absolute path for a valid path', () => {
      const result = service.checkPath('world/playerdata');

      expect(result).toContain('world/playerdata');
    });
  });

  describe('getAll', () => {
    it('should return all files and directories', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(readdir).mockResolvedValue([
        {
          name: 'logs',
          isDirectory: () => true,
        },
        {
          name: 'server.properties',
          isDirectory: () => false,
        },
      ] as any);

      const result = await service.getAll('');

      expect(result).toEqual([
        {
          name: 'logs',
          type: 'directory',
        },
        {
          name: 'server.properties',
          type: 'file',
        },
      ]);

      expect(readdir).toHaveBeenCalledWith('/minecraft/world', {
        withFileTypes: true,
      });
    });

    it("should throw NotFoundException when directory doesn't exist", async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(readdir).mockRejectedValue({
        code: 'ENOENT',
      });

      await expect(service.getAll('')).rejects.toThrow(NotFoundException);
    });
  });

  describe('createFile', () => {
    it('should create a file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(writeFile).mockResolvedValue(undefined);

      const result = await service.createFile({
        path: '',
        filename: 'test.txt',
        content: 'Hello World',
      });

      expect(writeFile).toHaveBeenCalledWith(
        '/minecraft/test.txt',
        'Hello World',
        { flag: 'wx' },
      );

      expect(result).toEqual({
        message: expect.any(String),
      });
    });

    it('should create an empty file if content is not provided', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(writeFile).mockResolvedValue(undefined);

      const result = await service.createFile({
        path: '',
        filename: 'test.txt',
      });

      expect(writeFile).toHaveBeenCalledWith('/minecraft/test.txt', '', {
        flag: 'wx',
      });
      expect(result).toEqual({
        message: expect.any(String),
      });
    });

    it('should throw ConflictException if file already exists', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(writeFile).mockRejectedValue({
        code: 'EEXIST',
      });

      await expect(
        service.createFile({
          path: '',
          filename: 'test.txt',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('createDir', () => {
    it('should create a directory', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(mkdir).mockResolvedValue(undefined);

      const result = await service.createDir({
        path: '',
        dirname: 'world',
      });

      expect(mkdir).toHaveBeenCalledWith('/minecraft/world');
      expect(result).toEqual({
        message: expect.any(String),
      });
    });
    it('should throw ConflictException if directory already exists', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(mkdir).mockRejectedValue({
        code: 'EEXIST',
      });

      await expect(
        service.createDir({
          path: '',
          dirname: 'world',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should delete all files', async () => {
      vi.spyOn(service, 'checkPath')
        .mockReturnValueOnce('/minecraft/file1.txt')
        .mockReturnValueOnce('/minecraft/file2.txt');

      vi.mocked(rm).mockResolvedValue(undefined);

      await service.delete({
        paths: ['file1.txt', 'file2.txt'],
      });

      expect(rm).toHaveBeenCalledTimes(2);

      expect(rm).toHaveBeenNthCalledWith(1, '/minecraft/file1.txt', {
        recursive: true,
      });

      expect(rm).toHaveBeenNthCalledWith(2, '/minecraft/file2.txt', {
        recursive: true,
      });
    });

    it("should throw NotFoundException when a file doesn't exist", async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/file.txt');

      vi.mocked(rm).mockRejectedValue({
        code: 'ENOENT',
      });

      await expect(
        service.delete({
          paths: ['file.txt'],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('rename', () => {
    it('should rename or move a file', async () => {
      vi.spyOn(service, 'checkPath')
        .mockReturnValueOnce('/minecraft/old.txt')
        .mockReturnValueOnce('/minecraft/new.txt');

      vi.mocked(rename).mockResolvedValue(undefined);

      const result = await service.renameOrMove({
        path: 'old.txt',
        newPath: 'new.txt',
      });

      expect(rename).toHaveBeenCalledWith(
        '/minecraft/old.txt',
        '/minecraft/new.txt',
      );

      expect(result).toEqual({
        message: expect.any(String),
      });
    });

    it('should throw NotFoundException if source does not exist', async () => {
      vi.mocked(rename).mockRejectedValue({
        code: 'ENOENT',
      });

      await expect(
        service.renameOrMove({
          path: 'missing.txt',
          newPath: 'new.txt',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('editFile', () => {
    it('should edit a file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue(
        '/minecraft/server.properties',
      );

      vi.mocked(writeFile).mockResolvedValue(undefined);

      const result = await service.editFile({
        path: 'server.properties',
        newContent: 'motd=Hello',
      });

      expect(writeFile).toHaveBeenCalledWith(
        '/minecraft/server.properties',
        'motd=Hello',
        { flag: 'r+' },
      );
      expect(result).toEqual({
        message: expect.any(String),
      });
    });

    it("should throw NotFoundException when the file doesn't exist", async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue(
        '/minecraft/server.properties',
      );

      vi.mocked(writeFile).mockRejectedValue({
        code: 'ENOENT',
      });

      await expect(
        service.editFile({
          path: 'server.properties',
          newContent: 'Hello',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('upload', () => {
    it('should upload a file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(createWriteStream).mockReturnValue('write-stream' as any);

      vi.mocked(pipeline).mockResolvedValue(undefined);

      const file = {
        filename: 'test.txt',
        file: 'file-stream',
      };

      const result = await service.upload(file, '');

      expect(service.checkPath).toHaveBeenCalledWith('test.txt');

      expect(createWriteStream).toHaveBeenCalledWith('/minecraft/test.txt');

      expect(pipeline).toHaveBeenCalledWith('file-stream', 'write-stream');

      expect(result).toEqual({
        message: expect.any(String),
      });
    });
  });

  describe('download', () => {
    it('should download a file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');
      vi.mocked(stat).mockReturnValue({
        isDirectory: () => false,
        size: 100,
      } as any);

      vi.mocked(createReadStream).mockReturnValue('file-stream' as any);

      const reply = {
        header: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnValue('response'),
      } as any;

      const result = await service.download('test.txt', reply);

      expect(reply.header).toHaveBeenCalledWith(
        'Content-Type',
        'application/octet-stream',
      );

      expect(reply.header).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="test.txt"',
      );

      expect(reply.header).toHaveBeenCalledWith('Content-Length', 100);

      expect(createReadStream).toHaveBeenCalledWith('/minecraft/test.txt');

      expect(reply.send).toHaveBeenCalledWith('file-stream');

      expect(result).toBe('response');
    });

    it('should reject directories', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(stat).mockReturnValue({
        isDirectory: () => true,
      } as any);

      const reply = {} as any;

      await expect(service.download('world', reply)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw NotFoundException when file doesn't exist", async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(stat).mockRejectedValue({ code: 'ENOENT' });

      await expect(service.download('test.txt', {} as any)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('wget', () => {
    it('should download a file using wget', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue(
        '/minecraft/mods/test.jar',
      );

      vi.mocked(mkdir).mockResolvedValue(undefined);

      vi.mocked(axios.get).mockResolvedValue({
        data: 'download-stream',
      });

      vi.mocked(createWriteStream).mockReturnValue('write-stream' as any);

      vi.mocked(pipeline).mockResolvedValue(undefined);

      const result = await service.wget({
        path: 'mods/test.jar',
        url: 'https://example.com/test.jar',
      });

      expect(mkdir).toHaveBeenCalledWith('/minecraft/mods', {
        recursive: true,
      });

      expect(axios.get).toHaveBeenCalledWith('https://example.com/test.jar', {
        responseType: 'stream',
      });

      expect(createWriteStream).toHaveBeenCalledWith(
        '/minecraft/mods/test.jar',
      );

      expect(pipeline).toHaveBeenCalledWith('download-stream', 'write-stream');

      expect(result).toEqual({
        message: 'WGET successful',
      });
    });
  });

  describe('compress', () => {
    it('should compress a directory successfully', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(stat).mockResolvedValue({
        isFile: () => false,
      } as any);

      const output = {
        on: vi.fn((event, callback) => {
          if (event === 'close') {
            callback();
          }

          return output;
        }),
      };

      vi.mocked(createWriteStream).mockReturnValue(output as any);

      const archive = {
        pipe: vi.fn().mockReturnThis(),
        directory: vi.fn().mockReturnThis(),
        finalize: vi.fn(),
        on: vi.fn().mockReturnThis(),
      };

      vi.mocked(archiver).mockReturnValue(archive as any);

      const result = await service.compress('world');

      expect(service.checkPath).toHaveBeenCalledWith('world');

      expect(createWriteStream).toHaveBeenCalledWith('/minecraft/world.zip');

      expect(archiver).toHaveBeenCalledWith('zip', {
        zlib: {
          level: 9,
        },
      });

      expect(archive.pipe).toHaveBeenCalledWith(output);

      expect(archive.directory).toHaveBeenCalledWith(
        '/minecraft/world',
        'world',
      );

      expect(archive.finalize).toHaveBeenCalled();

      expect(result).toEqual({
        message: 'Directory Compressed Successfully!',
      });
    });

    it('should throw BadRequestException if path is a file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/test.txt');

      vi.mocked(stat).mockResolvedValue({
        isFile: () => true,
      } as any);

      await expect(service.compress('test.txt')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('decompress', () => {
    it('should decompress a zip file', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world.zip');

      vi.mocked(stat).mockResolvedValue({
        isFile: () => true,
      } as any);

      const input = {
        pipe: vi.fn(),
      };

      vi.mocked(createReadStream).mockReturnValue(input as any);

      const extractor = {
        on: vi.fn((event, callback) => {
          if (event === 'close') {
            callback();
          }

          return extractor;
        }),
      };

      vi.mocked(unzipper.Extract).mockReturnValue(extractor as any);

      const result = await service.decompress('world.zip');

      expect(service.checkPath).toHaveBeenCalledWith('world.zip');

      expect(createReadStream).toHaveBeenCalledWith('/minecraft/world.zip');

      expect(unzipper.Extract).toHaveBeenCalledWith({
        path: '/minecraft/world',
      });

      expect(input.pipe).toHaveBeenCalledWith(extractor);

      expect(result).toEqual({
        message: expect.any(String),
      });
    });

    it('should throw NotFoundException when zip does not exist', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world.zip');

      vi.mocked(stat).mockRejectedValue({
        code: 'ENOENT',
      });

      await expect(service.decompress('world.zip')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should reject directories', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(stat).mockResolvedValue({
        isFile: () => false,
      } as any);

      await expect(service.decompress('world')).rejects.toThrow(
        BadRequestException,
      );
    });
    it('should reject directories', async () => {
      vi.spyOn(service, 'checkPath').mockReturnValue('/minecraft/world');

      vi.mocked(stat).mockResolvedValue({
        isFile: () => false,
      } as any);

      await expect(service.decompress('world')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
