import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { TrainersService } from './trainers.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateTrainerDto {
  @IsString()
  trainerId!: string;

  @IsString()
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  mobileNumber!: string;

  @IsString()
  salesforceProductionUsername!: string;

  @IsOptional()
  @IsString()
  salesforceUserId?: string;

  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  batchIds?: string[];

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class UpdateTrainerDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  mobileNumber?: string;

  @IsOptional()
  @IsString()
  salesforceProductionUsername?: string;

  @IsOptional()
  @IsString()
  salesforceUserId?: string;

  @IsOptional()
  @IsString()
  collegeId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  batchIds?: string[];

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class ToggleTrainerStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

@ApiTags('Trainers')
@Controller('trainers')
export class TrainersController {
  constructor(private readonly trainers: TrainersService) {}

  @Get()
  @RequirePermissions('trainers:read')
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
    @Query('collegeId') collegeId?: string,
    @Query('status') status?: RecordStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    return this.trainers.list({ search, collegeId: scopedCollege, status, page, limit });
  }

  @Get(':id')
  @RequirePermissions('trainers:read')
  findOne(@Param('id') id: string) {
    return this.trainers.findOne(id);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  create(@Body() dto: CreateTrainerDto, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.trainers.create(dto, userId, getClientMeta(req));
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTrainerDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.trainers.update(id, dto, userId, getClientMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleTrainerStatusDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.trainers.update(id, { status: dto.status }, userId, getClientMeta(req));
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.trainers.remove(id, userId, getClientMeta(req));
  }
}
