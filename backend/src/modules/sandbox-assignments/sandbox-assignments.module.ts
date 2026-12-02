import { Module } from '@nestjs/common';
import { SandboxAssignmentsService } from './sandbox-assignments.service';
import { SandboxAssignmentsController } from './sandbox-assignments.controller';

@Module({
  controllers: [SandboxAssignmentsController],
  providers: [SandboxAssignmentsService],
  exports: [SandboxAssignmentsService],
})
export class SandboxAssignmentsModule {}
