import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { DashboardService } from './dashboard.service';
import { StudentSessionsService } from './student-sessions.service';
import { StudentLeaderboardService } from './student-leaderboard.service';
import { Roles, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { StudentSandboxParamGuard } from '../../common/guards/auth.guards';

@ApiTags('Dashboards')
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly studentSessions: StudentSessionsService,
    private readonly studentLeaderboard: StudentLeaderboardService,
  ) {}

  @Get('admin')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  getAdminDashboard() {
    return this.dashboard.getAdminDashboard();
  }

  @Get('student')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getStudentDashboard(@CurrentUser() user: AuthenticatedContextUser) {
    return this.dashboard.getStudentDashboard(user);
  }

  @Get('student/performance')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getStudentPerformance(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('refresh') refresh?: string,
  ) {
    return this.dashboard.getStudentPerformance(user, {
      refresh: refresh === 'true' || refresh === '1',
    });
  }

  @Get('student/sessions')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getStudentSessions(@CurrentUser() user: AuthenticatedContextUser) {
    return this.studentSessions.getStudentSessions(user);
  }

  @Get('student/leaderboard')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getStudentLeaderboard(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('scope') scope?: string,
    @Query('category') category?: string,
  ) {
    return this.studentLeaderboard.getStudentLeaderboard(user, { scope, category });
  }

  @Get('trainer')
  @Roles(RoleCode.TRAINER)
  getTrainerDashboard(@CurrentUser() user: AuthenticatedContextUser) {
    return this.dashboard.getTrainerDashboard(user);
  }

  @Get('coordinator')
  @Roles(RoleCode.COLLEGE_COORDINATOR)
  getCoordinatorDashboard(@CurrentUser() user: AuthenticatedContextUser) {
    return this.dashboard.getCoordinatorDashboard(user);
  }
}
