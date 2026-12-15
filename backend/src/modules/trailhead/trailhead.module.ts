import { Module } from '@nestjs/common';
import { TrailheadController } from './trailhead.controller';
import { TrailheadProfileService } from './trailhead-profile.service';
import { TrailheadSyncService } from './trailhead-sync.service';
import { TrailheadCertificationService } from './trailhead-certification.service';
import { CoordinatorTrailheadController } from './coordinator-trailhead.controller';
import { CoordinatorTrailheadService } from './coordinator-trailhead.service';

@Module({
  controllers: [TrailheadController, CoordinatorTrailheadController],
  providers: [
    TrailheadProfileService,
    TrailheadSyncService,
    TrailheadCertificationService,
    CoordinatorTrailheadService,
  ],
  exports: [
    TrailheadProfileService,
    TrailheadSyncService,
    TrailheadCertificationService,
    CoordinatorTrailheadService,
  ],
})
export class TrailheadModule {}
