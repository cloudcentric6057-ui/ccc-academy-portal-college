import { Module } from '@nestjs/common';
import { TrailheadController } from './trailhead.controller';
import { TrailheadProfileService } from './trailhead-profile.service';
import { TrailheadSyncService } from './trailhead-sync.service';
import { TrailheadCertificationService } from './trailhead-certification.service';

@Module({
  controllers: [TrailheadController],
  providers: [TrailheadProfileService, TrailheadSyncService, TrailheadCertificationService],
  exports: [TrailheadProfileService, TrailheadSyncService, TrailheadCertificationService],
})
export class TrailheadModule {}
