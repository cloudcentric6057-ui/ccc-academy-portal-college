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
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RecordStatus, RoleCode } from '@prisma/client';
import { CollegesService } from './colleges.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateCollegeDto {
  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsEmail()
  email!: string;

  @IsString()
  contactNumber!: string;

  @IsString()
  address!: string;

  @IsString()
  coordinatorName!: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

class UpdateCollegeDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  contactNumber?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  coordinatorName?: string;

  @IsOptional()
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
