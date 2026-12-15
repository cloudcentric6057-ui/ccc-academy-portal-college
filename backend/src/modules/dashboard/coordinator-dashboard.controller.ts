import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { CoordinatorDashboardService } from './coordinator-dashboard.service';

@ApiTags('Coordinator Dashboard')
@Controller('coordinator/dashboard')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorDashboardController {
  constructor(private readonly coordinatorDashboard: CoordinatorDashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get full Coordinator Dashboard overview for assigned college' })
  getOverview(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getOverview(user);
  }

  @Get('student-activity')
  @ApiOperation({ summary: 'Get 30-day daily & 8-week weekly Salesforce Sandbox login activity' })
  getStudentActivity(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getStudentActivity(user);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Get Top 5 college learners by Trailhead points' })
  getLeaderboard(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getLeaderboard(user);
  }

  @Get('trailhead')
  @ApiOperation({ summary: 'Get college-wide Trailhead totals and rank distribution' })
  getTrailhead(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getTrailhead(user);
  }

  @Get('batches')
  @ApiOperation({ summary: 'Get batches overview with progress, weekly active, and attendance' })
  getBatches(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getBatches(user);
  }

  @Get('upcoming-sessions')
  @ApiOperation({ summary: 'Get next 5 upcoming sessions across college batches' })
  getUpcomingSessions(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getUpcomingSessions(user);
  }

  @Get('students-attention')
  @ApiOperation({ summary: 'Get students flagged for inactivity or low attendance' })
  getStudentsAttention(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getStudentsAttention(user);
  }

  @Get('curriculum-progress')
  @ApiOperation({ summary: 'Get M1–M9 curriculum module completion progress' })
  getCurriculumProgress(@CurrentUser() user: AuthenticatedContextUser) {
    return this.coordinatorDashboard.getCurriculumProgress(user);
  }
}
