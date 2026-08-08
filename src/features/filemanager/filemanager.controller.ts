import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';

import { FilemanagerService } from './filemanager.service';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import { type FastifyReply, type FastifyRequest } from 'fastify';
import {
  CreateDirDto,
  CreateFileDto,
  DeleteDto,
  EditFileDto,
  RenameDto,
  WgetDto,
} from 'src/type & schema/schema/filemanager';

@Controller('filemanager')
@Permissions(Permission.FILEMANAGER)
export class FileManagerController {
  constructor(private filemanagerService: FilemanagerService) {}

  @Get('get-all')
  async getFiles(@Query('path') path: string) {
    return this.filemanagerService.getAll(path);
  }
  @Get('get-file-content')
  async getFileContent(@Query('path') path: string) {
    return this.filemanagerService.getFileContent(path);
  }

  @Post('create-file')
  async createFile(@Body() body: CreateFileDto) {
    return this.filemanagerService.createFile(body);
  }

  @Post('create-dir')
  async createDir(@Body() body: CreateDirDto) {
    return this.filemanagerService.createDir(body);
  }

  @Post('delete')
  async deleteFile(@Body() body: DeleteDto) {
    return this.filemanagerService.delete(body);
  }

  @Put('rename')
  async rename(@Body() body: RenameDto) {
    return this.filemanagerService.renameOrMove(body);
  }

  @Put('edit-file')
  async editFile(@Body() body: EditFileDto) {
    return this.filemanagerService.editFile(body);
  }

  @Post('compress')
  async compressDir(@Query('path') path: string) {
    return this.filemanagerService.compress(path);
  }

  @Post('decompress')
  async decompressDir(@Query('path') path: string) {
    return this.filemanagerService.decompress(path);
  }

  @Post('upload')
  async upload(@Req() req: FastifyRequest) {
    let path = '.';

    for await (const part of req.parts()) {
      if (part.type === 'field' && part.fieldname === 'path') {
        path = part.value as string;
        continue;
      }

      if (part.type === 'file') {
        return this.filemanagerService.upload(part, path);
      }
    }

    throw new BadRequestException('No file provided');
  }

  @Get('download')
  async download(@Query('path') path: string, @Res() rep: FastifyReply) {
    return this.filemanagerService.download(path, rep);
  }

  @Post('wget')
  async wget(@Body() body: WgetDto) {
    return this.filemanagerService.wget(body);
  }
}
