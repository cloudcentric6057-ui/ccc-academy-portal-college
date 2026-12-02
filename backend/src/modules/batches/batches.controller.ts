import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { BatchesService } from './batches.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateBatchDto {
  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsString()
  collegeId!: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  sandboxOrgId?: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsString()
  description?: string;
}

class UpdateBatchDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  courseId?: string | null;

  @IsOptional()
  @IsString()
  trainerId?: string | null;

  @IsOptional()
  @IsString()
  sandboxOrgId?: string | null;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsString()
  description?: string | null;
}

class AssignBatchStudentsDto {
  @IsArray()
  @IsString({ each: true })
  studentIds!: string[];
}

@ApiTags('Batches')
@Controller('batches')
export class BatchesController {
  constructor(private readonly batches: BatchesService) {}

  @Get()
  @RequirePermissions('batches:read')
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
    @Query('collegeId') collegeId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('status') status?: RecordStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    const scopedTrainer = user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : trainerId;
    return this.batches.list({ search, collegeId: scopedCollege, trainerId: scopedTrainer, status, page, limit });
  }

  @Get(':id')
  @RequirePermissions('batches:read')
  async findOne(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    const batch = await this.batches.findOne(id);
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && batch.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only access batches of your college.');
    }
    if (user.roleCode === RoleCode.TRAINER && batch.trainerId !== user.trainerId) {
      throw new ForbiddenException('You can only access your assigned batches.');
    }
    return batch;
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('batches:write')
  create(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: CreateBatchDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && dto.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only create batches in your assigned college.');
    }
    return this.batches.create(dto, user.userId, getClientMeta(req));
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('batches:write')
  async update(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: UpdateBatchDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      const existing = await this.batches.findOne(id);
      if (existing.collegeId !== user.collegeId) {
        throw new ForbiddenException('Access denied.');
      }
    }
    return this.batches.update(id, dto, user.userId, getClientMeta(req));
  }

  @Post(':id/students')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('batches:write')
  async assignStudents(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: AssignBatchStudentsDto,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      const existing = await this.batches.findOne(id);
      if (existing.collegeId !== user.collegeId) {
        throw new ForbiddenException('Access denied.');
      }
    }
    return this.batches.assignStudents(id, dto.studentIds);
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('batches:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.batches.remove(id, userId, getClientMeta(req));
  }
}
