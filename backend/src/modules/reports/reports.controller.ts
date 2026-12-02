import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { RoleCode } from '@prisma/client';
import { ReportsService } from './reports.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';

@ApiTags('Reports')
@Controller('reports')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR, RoleCode.TRAINER)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('batches')
  @RequirePermissions('reports:read')
  batchSummary(@CurrentUser() user: AuthenticatedContextUser, @Query('collegeId') collegeId?: string) {
    return this.reports.batchSummary(user, collegeId);
  }

  @Get('export')
  @RequirePermissions('reports:read')
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('type') type: 'students' | 'batches' | 'assignments' | 'logins' = 'students',
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
  ) {
    const csv = await this.reports.exportReportCsv(type, user, { collegeId, batchId });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  }
}
