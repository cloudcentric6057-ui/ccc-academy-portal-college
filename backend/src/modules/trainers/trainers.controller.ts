import { Controller, Get, Post, Put, Patch, Delete, Param, Query, Body, Req, ForbiddenException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { TrainersService } from './trainers.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import {
  EmptyToNull,
  EmptyToUndefined,
  IsComplexPassword,
  IsSalesforceUserId,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  MatchesField,
  Trim,
} from '../../common/validation/field-validators';

class CreateTrainerDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Trainer ID is required.' })
  @IsValidCode({ message: 'Trainer ID must be 2–32 alphanumeric characters (e.g. TRN-001).' })
  trainerId!: string;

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
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. trainer@example.com).' })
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

  @IsOptional()
  @EmptyToUndefined()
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
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. trainer@example.com).' })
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
  @EmptyToNull()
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

class ResetTrainerPasswordDto {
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
  async findOne(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    const trainer = await this.trainers.findOne(id);
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && trainer.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only view trainers assigned to your college.');
    }
    if (user.roleCode === RoleCode.TRAINER && trainer.id !== user.trainerId) {
      throw new ForbiddenException('You can only view your own trainer profile.');
    }
    return trainer;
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

  @Post(':id/reset-password')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetTrainerPasswordDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.trainers.resetPassword(id, dto.password, dto.confirmPassword, userId, getClientMeta(req));
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('trainers:write')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.trainers.remove(id, userId, getClientMeta(req));
  }
}
