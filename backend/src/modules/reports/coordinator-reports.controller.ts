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

@ApiTags('Coordinator Reports')
@Controller('coordinator/reports')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorReportsController {
  constructor(private readonly coordinatorReports: CoordinatorReportsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get dynamic Coordinator Reports metadata and batch options' })
  getOverview(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('batchId') batchId?: string,
  ) {
    return this.coordinatorReports.getOverview(user, batchId);
  }

  @Get('export/:reportKey')
  @ApiOperation({ summary: 'Download CSV for any of the 7 Coordinator reports' })
  async exportReport(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('reportKey') reportKey: string,
    @Res() res: Response,
    @Req() req: Request,
    @Query('batchId') batchId?: string,
  ) {
    const { fileName, csv } = await this.coordinatorReports.exportReportCsv(
      user,
      reportKey,
      batchId,
      getClientMeta(req),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(csv);
  }
}
