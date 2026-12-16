import { Module } from '@nestjs/common';
import { TrailheadController } from './trailhead.controller';
import { TrailheadProfileService } from './trailhead-profile.service';
import { TrailheadSyncService } from './trailhead-sync.service';
import { TrailheadCertificationService } from './trailhead-certification.service';
import { CoordinatorTrailheadController } from './coordinator-trailhead.controller';
import { CoordinatorTrailheadService } from './coordinator-trailhead.service';
import { AdminTrailheadController } from './admin-trailhead.controller';
import { AdminTrailheadService } from './admin-trailhead.service';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';

@Module({
  imports: [SalesforceApiModule],
  controllers: [
    TrailheadController,
    CoordinatorTrailheadController,
    AdminTrailheadController,
  ],
  providers: [
    TrailheadProfileService,
    TrailheadSyncService,
    TrailheadCertificationService,
    CoordinatorTrailheadService,
    AdminTrailheadService,
  ],
  exports: [
    TrailheadProfileService,
    TrailheadSyncService,
    TrailheadCertificationService,
    CoordinatorTrailheadService,
    AdminTrailheadService,
  ],
})
export class TrailheadModule {}
