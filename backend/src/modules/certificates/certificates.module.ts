import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { TrailheadModule } from '../trailhead/trailhead.module';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';
import { CertificatesController } from './certificates.controller';
import { CertificatesEligibilityService } from './certificates-eligibility.service';
import { CertificatesService } from './certificates.service';

@Module({
  imports: [DashboardModule, TrailheadModule, SalesforceApiModule],
  controllers: [CertificatesController],
  providers: [CertificatesEligibilityService, CertificatesService],
  exports: [CertificatesEligibilityService, CertificatesService],
})
export class CertificatesModule {}
