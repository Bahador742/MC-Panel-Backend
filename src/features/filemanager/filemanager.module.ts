import { Module } from '@nestjs/common';
import { FileManagerController } from './filemanager.controller';
import { FilemanagerService } from './filemanager.service';

@Module({
  controllers: [FileManagerController],
  providers: [FilemanagerService],
})
export class FilemanagerModule {}
