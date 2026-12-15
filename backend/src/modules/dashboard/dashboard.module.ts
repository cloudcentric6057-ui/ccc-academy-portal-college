import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { CoordinatorDashboardService } from './coordinator-dashboard.service';
import { CoordinatorDashboardController } from './coordinator-dashboard.controller';
import { CoordinatorSessionsService } from './coordinator-sessions.service';
import { CoordinatorSessionsController } from './coordinator-sessions.controller';
import { CoordinatorLeaderboardService } from './coordinator-leaderboard.service';
import { CoordinatorLeaderboardController } from './coordinator-leaderboard.controller';
import { TrailheadService } from './trailhead.service';
import { StudentSessionsService } from './student-sessions.service';
import { StudentLeaderboardService } from './student-leaderboard.service';
import { SalesforceApiModule } from '../salesforce-api/salesforce-api.module';
import { TrailheadModule } from '../trailhead/trailhead.module';

@Module({
  imports: [SalesforceApiModule, TrailheadModule],
  controllers: [
    DashboardController,
    CoordinatorDashboardController,
    CoordinatorSessionsController,
    CoordinatorLeaderboardController,
  ],
  providers: [
    DashboardService,
    CoordinatorDashboardService,
    CoordinatorSessionsService,
    CoordinatorLeaderboardService,
    TrailheadService,
    StudentSessionsService,
    StudentLeaderboardService,
  ],
  exports: [
    StudentSessionsService,
    CoordinatorDashboardService,
    CoordinatorSessionsService,
    CoordinatorLeaderboardService,
  ],
})
export class DashboardModule {}
