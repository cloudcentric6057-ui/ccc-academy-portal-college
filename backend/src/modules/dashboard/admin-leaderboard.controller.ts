import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Response } from 'express';
import { Roles } from '../../common/decorators/auth.decorators';
import { AdminLeaderboardService } from './admin-leaderboard.service';

@ApiTags('Admin Leaderboard')
@Controller('admin/leaderboard')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class AdminLeaderboardController {
  constructor(private readonly leaderboard: AdminLeaderboardService) {}

  @Get()
  @ApiOperation({
    summary:
      'Get admin global leaderboard with metric tabs, college/batch filters, podium, search, and pagination',
  })
  getLeaderboard(
    @Query('category') category?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.leaderboard.getLeaderboard({
      category,
      collegeId,
      batchId,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
  }

  @Get('export-csv')
  @ApiOperation({ summary: 'Export filtered admin leaderboard rows as CSV' })
  async exportCsv(
    @Res() res: Response,
    @Query('category') category?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.leaderboard.exportCsv({
      category,
      collegeId,
      batchId,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="admin-leaderboard.csv"',
    );
    res.send(csv);
  }
}
