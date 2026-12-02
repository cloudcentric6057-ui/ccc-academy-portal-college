import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsUrl, Min } from 'class-validator';
import { Request } from 'express';
import { OrgKind, RecordStatus, RoleCode, SandboxType } from '@prisma/client';
import { SandboxesService } from './sandboxes.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateSandboxDto {
  @IsString()
  name!: string;

  @IsString()
  orgId!: string;

  @IsUrl({ require_tld: true })
  instanceUrl!: string;

  @IsUrl({ require_tld: true })
  loginUrl!: string;

  @IsOptional()
  @IsEnum(OrgKind)
  orgKind?: OrgKind;

  @IsOptional()
  @IsEnum(SandboxType)
  sandboxType?: SandboxType;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsString()
  oauthClientId!: string;

  @IsString()
  oauthClientSecret!: string;

  @IsOptional()
  @IsString()
  apiVersion?: string;

  @IsString()
  callbackUrl!: string;

  @IsOptional()
  @IsString()
  scopes?: string;
}

class UpdateSandboxDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  orgId?: string;

  @IsOptional()
  @IsUrl({ require_tld: true })
  instanceUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: true })
  loginUrl?: string;

  @IsOptional()
  @IsEnum(OrgKind)
  orgKind?: OrgKind;

  @IsOptional()
  @IsEnum(SandboxType)
  sandboxType?: SandboxType;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number | null;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsString()
  collegeId?: string | null;

  @IsOptional()
  @IsString()
  oauthClientId?: string;

  @IsOptional()
  @IsString()
  oauthClientSecret?: string;

  @IsOptional()
  @IsString()
  apiVersion?: string;

  @IsOptional()
  @IsString()
  callbackUrl?: string;

  @IsOptional()
  @IsString()
  scopes?: string;
}

class ToggleSandboxStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

@ApiTags('Salesforce Orgs & Sandboxes')
@Controller('sandboxes')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
export class SandboxesController {
  constructor(private readonly sandboxes: SandboxesService) {}

  @Get()
  @RequirePermissions('sandboxes:read')
  list(
    @Query('search') search?: string,
    @Query('orgKind') orgKind?: OrgKind,
    @Query('sandboxType') sandboxType?: SandboxType,
    @Query('status') status?: RecordStatus,
    @Query('collegeId') collegeId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.sandboxes.list({ search, orgKind, sandboxType, status, collegeId, page, limit });
  }

  @Get(':id')
  @RequirePermissions('sandboxes:read')
  findOne(@Param('id') id: string) {
    return this.sandboxes.findOne(id);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  create(@Body() dto: CreateSandboxDto, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.sandboxes.create(dto, userId, getClientMeta(req));
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSandboxDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.sandboxes.update(id, dto, userId, getClientMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleSandboxStatusDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.sandboxes.update(id, { status: dto.status }, userId, getClientMeta(req));
  }

  @Post(':id/test-connection')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  testConnection(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.sandboxes.testConnection(id, userId, getClientMeta(req));
  }

  @Post(':id/assign-batch/:batchId')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  assignToBatch(
    @Param('id') id: string,
    @Param('batchId') batchId: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.sandboxes.assignToBatch(id, batchId, userId);
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('sandboxes:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.sandboxes.remove(id, userId, getClientMeta(req));
  }
}
