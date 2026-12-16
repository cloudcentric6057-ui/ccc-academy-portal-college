import { Controller, Get, Param, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Request, Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { CoordinatorReportsService } from './coordinator-reports.service';

@ApiTags('Admin Reports')
@Controller('admin/reports')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.TRAINER)
export class AdminReportsController {
  constructor(private readonly reports: CoordinatorReportsService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get dynamic Admin Reports metadata, college options, and batch options',
  })
  getOverview(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
  ) {
    return this.reports.getAdminOverview(user, { collegeId, batchId });
  }

  @Get('export/:reportKey')
  @ApiOperation({ summary: 'Download CSV for any of the 7 Admin reports' })
  async exportReport(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('reportKey') reportKey: string,
    @Res() res: Response,
    @Req() req: Request,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
  ) {
    const { fileName, csv } = await this.reports.exportAdminReportCsv(
      user,
      reportKey,
      { collegeId, batchId },
      getClientMeta(req),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(csv);
  }
}
