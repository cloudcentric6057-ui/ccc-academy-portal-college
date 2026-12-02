import { Module } from '@nestjs/common';
import { SandboxesService } from './sandboxes.service';
import { SandboxesController } from './sandboxes.controller';

@Module({
  controllers: [SandboxesController],
  providers: [SandboxesService],
  exports: [SandboxesService],
})
export class SandboxesModule {}
