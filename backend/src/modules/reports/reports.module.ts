import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { CoordinatorReportsService } from './coordinator-reports.service';
import { CoordinatorReportsController } from './coordinator-reports.controller';
import { AdminReportsController } from './admin-reports.controller';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';

@Module({
  imports: [SalesforceApiModule],
  controllers: [ReportsController, CoordinatorReportsController, AdminReportsController],
  providers: [ReportsService, CoordinatorReportsService],
  exports: [CoordinatorReportsService],
})
export class ReportsModule {}
