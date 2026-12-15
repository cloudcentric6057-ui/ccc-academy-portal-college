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
import { CoordinatorTrailheadService } from './coordinator-trailhead.service';

class RefreshTrailheadDto {
  @IsOptional()
  @IsString()
  batchId?: string;
}

@ApiTags('Coordinator Trailhead')
@Controller('coordinator/trailhead')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorTrailheadController {
  constructor(private readonly coordinatorTrailhead: CoordinatorTrailheadService) {}

  @Get()
  @ApiOperation({ summary: 'Get Trailhead summary KPIs, 12-week points trend, rank distribution, and paginated student profiles' })
  getOverview(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('batchId') batchId?: string,
    @Query('rank') rank?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.coordinatorTrailhead.getOverview(user, {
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
  @ApiOperation({ summary: 'Export filtered student Trailhead profiles as CSV' })
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('batchId') batchId?: string,
    @Query('rank') rank?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.coordinatorTrailhead.exportCsv(user, {
      batchId,
      rank,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="coordinator-trailhead-profiles.csv"',
    );
    res.send(csv);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh student Trailhead profiles from Salesforce / Trailblazer' })
  refreshFromSalesforce(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() body: RefreshTrailheadDto,
    @Req() req: Request,
  ) {
    return this.coordinatorTrailhead.refreshFromSalesforce(
      user,
      body?.batchId,
      getClientMeta(req),
    );
  }
}
