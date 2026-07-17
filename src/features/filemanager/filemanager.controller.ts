import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UsePipes,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation';
import {
  type createDirDTO,
  createDirSchema,
  createFileSchema,
  type createFileDTO,
  deleteSchema,
  type deleteDTO,
  renameSchema,
  type renameDTO,
  editFileSchema,
  type editFileDTO,
  uploadFileSchema,
  type wgetDTO,
  wgetSchema,
} from 'src/type & schema/schema/filemanager';
import { FilemanagerService } from './filemanager.service';
import { Permissions } from '../auth/auth.guard';
import { Permission } from 'src/type & schema/types/user-permissions';
import { type FastifyReply, type FastifyRequest } from 'fastify';

@Controller('filemanager')
@Permissions(Permission.FILEMANAGER)
export class FileManagerController {
  constructor(private filemanagerService: FilemanagerService) {}

  @Get('get-all')
  async getFiles(@Query('path') path: string) {
    return this.filemanagerService.getAll(path);
  }

  @Post('create-file')
  @UsePipes(new ZodValidationPipe(createFileSchema))
  async createFile(@Body() body: createFileDTO) {
    return this.filemanagerService.createFile(body);
  }

  @Post('create-dir')
  @UsePipes(new ZodValidationPipe(createDirSchema))
  async createDir(@Body() body: createDirDTO) {
    return this.filemanagerService.createDir(body);
  }

  @Post('delete')
  @UsePipes(new ZodValidationPipe(deleteSchema))
  async deleteFile(@Body() body: deleteDTO) {
    return this.filemanagerService.delete(body);
  }

  @Put('rename')
  @UsePipes(new ZodValidationPipe(renameSchema))
  async rename(@Body() body: renameDTO) {
    return this.filemanagerService.renameOrMove(body);
  }

  @Put('edit-file')
  @UsePipes(new ZodValidationPipe(editFileSchema))
  async editFile(@Body() body: editFileDTO) {
    return this.filemanagerService.editFile(body);
  }

  @Post('compress/:path')
  async compressDir(@Param('path') path: string) {
      return this.filemanagerService.compress(path)
  }

  @Post('decompress/:path')
  async decompressDir(@Param('path') path: string) {

  }

  @Post('upload')
  @UsePipes(new ZodValidationPipe(uploadFileSchema))
  async upload(@Req() req: FastifyRequest) {
    let file;
    let path = '';

    for await (const part of req.parts()) {
      if (part.type === 'file') file = part;

      if (part.type === 'field' && part.fieldname === 'path')
        path = part.value as string;
    }

    return this.filemanagerService.upload(file, path);
  }

  @Get('download/:path')
  async download(@Param('path') path: string, @Res() rep: FastifyReply) {
    return this.filemanagerService.download(path, rep);
  }

  @Post('wget')
  @UsePipes(new ZodValidationPipe(wgetSchema))
  async wget(@Body() body: wgetDTO) {
    return this.filemanagerService.wget(body);
  }
}
