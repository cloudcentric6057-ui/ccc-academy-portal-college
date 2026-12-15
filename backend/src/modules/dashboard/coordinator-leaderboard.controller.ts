import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { CoordinatorLeaderboardService } from './coordinator-leaderboard.service';

@ApiTags('Coordinator Leaderboard')
@Controller('coordinator/leaderboard')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorLeaderboardController {
  constructor(private readonly leaderboard: CoordinatorLeaderboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get college-scoped leaderboard with category tabs, top 3 podium, filters, and pagination' })
  getLeaderboard(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('category') category?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.leaderboard.getLeaderboard(user, {
      category,
      batchId,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
  }

  @Get('export-csv')
  @ApiOperation({ summary: 'Export coordinator leaderboard rows as CSV' })
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('category') category?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.leaderboard.exportCsv(user, {
      category,
      batchId,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="coordinator-leaderboard.csv"',
    );
    res.send(csv);
  }
}
