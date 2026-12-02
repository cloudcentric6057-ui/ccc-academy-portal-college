import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';

@Module({
  imports: [SalesforceApiModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
