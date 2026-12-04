import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { Request } from 'express';
import { OrgKind, RecordStatus, RoleCode, SandboxType } from '@prisma/client';
import { SandboxesService } from './sandboxes.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import {
  API_VERSION_REGEX,
  EmptyToNull,
  EmptyToUndefined,
  IsSalesforceOrgId,
  IsValidWebUrl,
  Trim,
} from '../../common/validation/field-validators';

class CreateSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Org / Sandbox Name is required.' })
  @MinLength(2, { message: 'Org / Sandbox Name must be at least 2 characters.' })
  @MaxLength(120)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Organization ID is required.' })
  @IsSalesforceOrgId()
  orgId!: string;

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Instance URL is required.' })
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).',
  })
  instanceUrl!: string;

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Login URL is required.' })
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS Login URL (e.g. https://test.salesforce.com).',
  })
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
  @EmptyToUndefined()
  @Type(() => Number)
  @IsInt({ message: 'Student Capacity must be a whole number.' })
  @Min(1, { message: 'Student Capacity must be at least 1.' })
  capacity?: number;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Connected App OAuth Client ID is required.' })
  oauthClientId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'OAuth Client Secret is required.' })
  oauthClientSecret!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Matches(API_VERSION_REGEX, { message: 'API Version must follow the format v66.0.' })
  apiVersion?: string;

  @Trim()
  @IsNotEmpty({ message: 'OAuth Callback URL is required.' })
  @IsValidWebUrl(false, {
    message: 'Please enter a valid HTTP/HTTPS Callback URL (e.g. http://localhost:4000/api/auth/salesforce/callback).',
  })
  callbackUrl!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  scopes?: string;
}

class UpdateSandboxDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Org / Sandbox Name cannot be empty.' })
  @MinLength(2, { message: 'Org / Sandbox Name must be at least 2 characters.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Organization ID cannot be empty.' })
  @IsSalesforceOrgId()
  orgId?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).',
  })
  instanceUrl?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS Login URL (e.g. https://test.salesforce.com).',
  })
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
  @EmptyToNull()
  @Type(() => Number)
  @IsInt({ message: 'Student Capacity must be a whole number.' })
  @Min(1, { message: 'Student Capacity must be at least 1.' })
  capacity?: number | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  collegeId?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Connected App OAuth Client ID cannot be empty.' })
  oauthClientId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  oauthClientSecret?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Matches(API_VERSION_REGEX, { message: 'API Version must follow the format v66.0.' })
  apiVersion?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(false, {
    message: 'Please enter a valid HTTP/HTTPS Callback URL.',
  })
  callbackUrl?: string;

  @IsOptional()
  @EmptyToUndefined()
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
