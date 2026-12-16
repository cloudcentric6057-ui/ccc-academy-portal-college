import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request, Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { AdminSessionsService } from './admin-sessions.service';

class CreateAdminSessionDto {
  @IsString()
  @IsNotEmpty()
  collegeId!: string;

  @IsString()
  @IsNotEmpty()
  batchId!: string;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  moduleCode!: string;

  @IsString()
  @IsNotEmpty()
  scheduledDate!: string;

  @IsString()
  @IsNotEmpty()
  startTime!: string;

  @IsString()
  @IsNotEmpty()
  endTime!: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  trainerName?: string;

  @IsOptional()
  @IsString()
  materials?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

class UpdateAdminSessionDto {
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
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsString()
  timeRange?: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  trainerName?: string;

  @IsOptional()
  @IsString()
  materials?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

@ApiTags('Admin Sessions')
@Controller('admin/sessions')
@Roles(
  RoleCode.SUPER_ADMIN,
  RoleCode.ADMIN,
  RoleCode.COLLEGE_COORDINATOR,
  RoleCode.TRAINER,
)
export class AdminSessionsController {
  constructor(private readonly adminSessions: AdminSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'List paginated sessions across colleges and batches with KPI summary' })
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('status') status?: string,
    @Query('moduleCode') moduleCode?: string,
    @Query('date') date?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    return this.adminSessions.list(user, {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
      collegeId,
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
  @ApiOperation({ summary: 'Export filtered sessions as CSV' })
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('status') status?: string,
    @Query('moduleCode') moduleCode?: string,
    @Query('date') date?: string,
    @Query('search') search?: string,
  ) {
    const csv = await this.adminSessions.exportCsv(user, {
      collegeId,
      batchId,
      status,
      moduleCode,
      date,
      search,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="admin-sessions.csv"');
    res.send(csv);
  }

  @Post()
  @ApiOperation({ summary: 'Schedule a new session for a college batch' })
  createSession(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() body: CreateAdminSessionDto,
    @Req() req: Request,
  ) {
    return this.adminSessions.createSession(user, body, getClientMeta(req));
  }

  @Get(':batchId/:sessionNumber')
  @ApiOperation({ summary: 'Get session details and student attendance roster' })
  getDetail(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('batchId') batchId: string,
    @Param('sessionNumber', ParseIntPipe) sessionNumber: number,
  ) {
    return this.adminSessions.getSessionDetail(user, batchId, sessionNumber);
  }

  @Put(':batchId/:sessionNumber')
  @ApiOperation({ summary: 'Update session schedule, topic, trainer, materials, or status' })
  updateSession(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('batchId') batchId: string,
    @Param('sessionNumber', ParseIntPipe) sessionNumber: number,
    @Body() body: UpdateAdminSessionDto,
    @Req() req: Request,
  ) {
    return this.adminSessions.updateSession(
      user,
      batchId,
      sessionNumber,
      body || {},
      getClientMeta(req),
    );
  }
}
