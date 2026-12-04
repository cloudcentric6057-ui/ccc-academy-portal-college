import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { DashboardService } from './dashboard.service';
import { Roles, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { StudentSandboxParamGuard } from '../../common/guards/auth.guards';

@ApiTags('Dashboards')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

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
