import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { CollegesService } from './colleges.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import {
  EmptyToUndefined,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  Trim,
} from '../../common/validation/field-validators';

class CreateCollegeDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Name is required.' })
  @MinLength(2, { message: 'College Name must be at least 2 characters.' })
  @MaxLength(150)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Code is required.' })
  @IsValidCode({ message: 'College Code must be 2–32 alphanumeric characters (e.g. COEP001).' })
  code!: string;

  @Trim()
  @IsNotEmpty({ message: 'Email Address is required.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Contact Number is required.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  contactNumber!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(3, { message: 'Address must be at least 3 characters.' })
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(120)
  campusName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  state?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  country?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Coordinator Name (e.g. Rahul Sharma).' })
  coordinatorName!: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class UpdateCollegeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Name cannot be empty.' })
  @MinLength(2, { message: 'College Name must be at least 2 characters.' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Code cannot be empty.' })
  @IsValidCode({ message: 'College Code must be 2–32 alphanumeric characters (e.g. COEP001).' })
  code?: string;

  @IsOptional()
  @Trim()
  @IsNotEmpty({ message: 'Email Address cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Contact Number cannot be empty.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  contactNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Address cannot be empty.' })
  @MinLength(3, { message: 'Address must be at least 3 characters.' })
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(120)
  campusName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  state?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Coordinator Name (e.g. Rahul Sharma).' })
  coordinatorName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class ToggleStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

@ApiTags('Colleges')
@Controller('colleges')
export class CollegesController {
  constructor(private readonly colleges: CollegesService) {}

  @Get()
  @RequirePermissions('colleges:read')
  @ApiOperation({ summary: 'List colleges with search, status filter, and pagination' })
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
    @Query('status') status?: RecordStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId) {
      return this.colleges.findOne(user.collegeId).then((c) => ({
        items: [c],
        total: 1,
        page: 1,
        limit: 1,
        pages: 1,
      }));
    }
    return this.colleges.list({ search, status, page, limit });
  }

  @Get('export-csv')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @ApiOperation({ summary: 'Export filtered colleges list as CSV' })
  async exportCsv(
    @Res() res: Response,
    @Query('search') search?: string,
    @Query('status') status?: RecordStatus,
  ) {
    const csv = await this.colleges.exportCsv({ search, status });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="admin-colleges.csv"');
    res.send(csv);
  }

  @Get(':id')
  @RequirePermissions('colleges:read')
  findOne(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId !== id) {
      throw new ForbiddenException('You can only view your assigned college.');
    }
    return this.colleges.findOne(id);
  }

  @Get(':id/options')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @ApiOperation({ summary: 'Get filtered courses, batches, trainers, and sandboxes for a college' })
  getFormOptions(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId !== id) {
      throw new ForbiddenException('You can only access your assigned college.');
    }
    return this.colleges.getFormOptions(id);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('colleges:write')
  create(@Body() dto: CreateCollegeDto, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.colleges.create(dto, userId, getClientMeta(req));
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('colleges:write')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCollegeDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.colleges.update(id, dto, userId, getClientMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('colleges:write')
  toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleStatusDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.colleges.update(id, { status: dto.status }, userId, getClientMeta(req));
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('colleges:delete')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.colleges.remove(id, userId, getClientMeta(req));
  }
}
