import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { CoordinatorsService } from './coordinators.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import {
  EmptyToUndefined,
  IsComplexPassword,
  IsSalesforceUserId,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  MatchesField,
  Trim,
} from '../../common/validation/field-validators';

class CreateCoordinatorDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Code is required.' })
  @IsValidCode({ message: 'Coordinator Code must be 2–32 alphanumeric characters (e.g. CRD-001).' })
  coordinatorCode!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
  fullName!: string;

  @Trim()
  @IsNotEmpty({ message: 'Email Address is required.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Mobile Number is required.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  mobileNumber!: string;

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Production Username is required.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. coordinator@example.com).' })
  salesforceProductionUsername!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsComplexPassword()
  password!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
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
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
  fullName?: string;

  @IsOptional()
  @Trim()
  @IsNotEmpty({ message: 'Email Address cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Mobile Number cannot be empty.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  mobileNumber?: string;

  @IsOptional()
  @Trim()
  @IsNotEmpty({ message: 'Salesforce Production Username cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. coordinator@example.com).' })
  salesforceProductionUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @IsComplexPassword()
  password?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId?: string;

  @IsOptional()
  @IsObject()
  accessScope?: Record<string, boolean>;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class ResetCoordinatorPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsComplexPassword()
  password!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;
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

  @Post(':id/reset-password')
  @RequirePermissions('coordinators:write')
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetCoordinatorPasswordDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.coordinators.resetPassword(id, dto.password, dto.confirmPassword, userId, getClientMeta(req));
  }

  @Delete(':id')
  @RequirePermissions('coordinators:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.coordinators.remove(id, userId, getClientMeta(req));
  }
}
