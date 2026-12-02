import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { LoginStatus, RoleCode } from '@prisma/client';
import { AuditLogsService } from './audit-logs.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';

@ApiTags('Audit & Login History')
@Controller('audit-logs')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: 'List audit logs with filtering & pagination' })
  listAuditLogs(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('action') action?: string,
    @Query('status') status?: string,
    @Query('collegeId') collegeId?: string,
    @Query('studentId') studentId?: string,
    @Query('sandboxOrgId') sandboxOrgId?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const scopedCollegeId =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    return this.auditLogs.findAuditLogs({
      action,
      status,
      collegeId: scopedCollegeId,
      studentId,
      sandboxOrgId,
      search,
      page,
      limit,
    });
  }

  @Get('logins')
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: 'List login history including failed login attempts' })
  listLoginHistory(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('status') status?: LoginStatus,
    @Query('collegeId') collegeId?: string,
    @Query('studentId') studentId?: string,
    @Query('salesforceOrgId') salesforceOrgId?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const scopedCollegeId =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    return this.auditLogs.findLoginHistory({
      status,
      collegeId: scopedCollegeId,
      studentId,
      salesforceOrgId,
      search,
      page,
      limit,
    });
  }
}
