import { Body, Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { Request, Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { AdminTrailheadService } from './admin-trailhead.service';

class AdminRefreshTrailheadDto {
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;
}

@ApiTags('Admin Trailhead')
@Controller('admin/trailhead')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class AdminTrailheadController {
  constructor(private readonly adminTrailhead: AdminTrailheadService) {}

  @Get()
  @ApiOperation({
    summary:
      'Get global Trailhead KPIs, 12-week points trend, rank distribution, college/batch filters, and paginated profiles',
  })
  getOverview(
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('rank') rank?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminTrailhead.getOverview({
      collegeId,
      batchId,
      rank,
      search,
      sortBy,
      sortOrder,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
    });
  }

  @Get('export-csv')
  @ApiOperation({ summary: 'Export filtered student Trailhead profiles across colleges as CSV' })
  async exportCsv(
    @Res() res: Response,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('rank') rank?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.adminTrailhead.exportCsv({
      collegeId,
      batchId,
      rank,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="admin-trailhead-profiles.csv"',
    );
    res.send(csv);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh student Trailhead profiles from Salesforce / Trailblazer' })
  refreshFromSalesforce(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() body: AdminRefreshTrailheadDto,
    @Req() req: Request,
  ) {
    return this.adminTrailhead.refreshFromSalesforce(
      user,
      { collegeId: body?.collegeId, batchId: body?.batchId },
      getClientMeta(req),
    );
  }
}
