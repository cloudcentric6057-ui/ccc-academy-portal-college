import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { TrailheadService } from './trailhead.service';
import { StudentSessionsService } from './student-sessions.service';
import { StudentLeaderboardService } from './student-leaderboard.service';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';
import { TrailheadModule } from '../trailhead/trailhead.module';

@Module({
  imports: [SalesforceApiModule, TrailheadModule],
  controllers: [DashboardController],
  providers: [DashboardService, TrailheadService, StudentSessionsService, StudentLeaderboardService],
  exports: [StudentSessionsService],
})
export class DashboardModule {}
