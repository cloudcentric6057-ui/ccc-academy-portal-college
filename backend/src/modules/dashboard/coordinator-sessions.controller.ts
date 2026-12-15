import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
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
import { CoordinatorSessionsService } from './coordinator-sessions.service';

class UpdateCoordinatorSessionDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  moduleCode?: string;

  @IsOptional()
  @IsString()
  scheduledDate?: string;

  @IsOptional()
  @IsString()
  timeRange?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

@ApiTags('Coordinator Sessions')
@Controller('coordinator/sessions')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorSessionsController {
  constructor(private readonly coordinatorSessions: CoordinatorSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'List paginated college sessions with summary KPIs and dynamic filters' })
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('batchId') batchId?: string,
    @Query('status') status?: string,
    @Query('moduleCode') moduleCode?: string,
    @Query('date') date?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    return this.coordinatorSessions.list(user, {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
      batchId,
      status,
      moduleCode,
      date,
      search,
      sortBy,
      sortOrder,
    });
  }

  @Get('export-csv')
  @ApiOperation({ summary: 'Export filtered coordinator sessions as CSV' })
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('batchId') batchId?: string,
    @Query('status') status?: string,
    @Query('moduleCode') moduleCode?: string,
    @Query('date') date?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.coordinatorSessions.exportCsv(user, {
      batchId,
      status,
      moduleCode,
      date,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="coordinator-sessions.csv"',
    );
    res.send(csv);
  }

  @Get(':batchId/:sessionNumber')
  @ApiOperation({ summary: 'Get session details and student attendance roster' })
  getDetail(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('batchId') batchId: string,
    @Param('sessionNumber', ParseIntPipe) sessionNumber: number,
  ) {
    return this.coordinatorSessions.getSessionDetail(user, batchId, sessionNumber);
  }

  @Put(':batchId/:sessionNumber')
  @ApiOperation({ summary: 'Update session schedule, topic, or status' })
  updateSession(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('batchId') batchId: string,
    @Param('sessionNumber', ParseIntPipe) sessionNumber: number,
    @Body() body: UpdateCoordinatorSessionDto,
    @Req() req: Request,
  ) {
    return this.coordinatorSessions.updateSession(
      user,
      batchId,
      sessionNumber,
      body || {},
      getClientMeta(req),
    );
  }
}
