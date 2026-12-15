import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { CoordinatorReportsService } from './coordinator-reports.service';
import { CoordinatorReportsController } from './coordinator-reports.controller';

@Module({
  controllers: [ReportsController, CoordinatorReportsController],
  providers: [ReportsService, CoordinatorReportsService],
  exports: [CoordinatorReportsService],
})
export class ReportsModule {}
