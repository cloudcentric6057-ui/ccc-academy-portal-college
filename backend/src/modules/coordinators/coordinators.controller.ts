import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { CoordinatorsService } from './coordinators.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateCoordinatorDto {
  @IsString()
  coordinatorCode!: string;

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

  @IsString()
  collegeId!: string;

  @IsOptional()
  @IsObject()
  accessScope?: Record<string, boolean>;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class UpdateCoordinatorDto {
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
  collegeId?: string;

  @IsOptional()
  @IsObject()
  accessScope?: Record<string, boolean>;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class ToggleCoordStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

@ApiTags('Coordinators')
@Controller('coordinators')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class CoordinatorsController {
  constructor(private readonly coordinators: CoordinatorsService) {}

  @Get()
  @RequirePermissions('coordinators:read')
  list(
    @Query('search') search?: string,
    @Query('collegeId') collegeId?: string,
    @Query('status') status?: RecordStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.coordinators.list({ search, collegeId, status, page, limit });
  }

  @Get(':id')
  @RequirePermissions('coordinators:read')
  findOne(@Param('id') id: string) {
    return this.coordinators.findOne(id);
  }

  @Post()
  @RequirePermissions('coordinators:write')
  create(@Body() dto: CreateCoordinatorDto, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.coordinators.create(dto, userId, getClientMeta(req));
  }

  @Put(':id')
  @RequirePermissions('coordinators:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCoordinatorDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.coordinators.update(id, dto, userId, getClientMeta(req));
  }

  @Patch(':id/status')
  @RequirePermissions('coordinators:write')
  toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleCoordStatusDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.coordinators.update(id, { status: dto.status }, userId, getClientMeta(req));
  }

  @Delete(':id')
  @RequirePermissions('coordinators:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.coordinators.remove(id, userId, getClientMeta(req));
  }
}
