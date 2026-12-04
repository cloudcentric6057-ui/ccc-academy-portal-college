import { Controller, Get, Post, Put, Delete, Param, Query, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { RecordStatus, RoleCode } from '@prisma/client';
import { CoursesService } from './courses.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { EmptyToUndefined, IsValidCode, Trim } from '../../common/validation/field-validators';

class CreateCourseDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Name is required.' })
  @MinLength(2, { message: 'Course Name must be at least 2 characters.' })
  @MaxLength(120)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Code is required.' })
  @IsValidCode({ message: 'Course Code must be 2–32 alphanumeric characters (e.g. COMP).' })
  code!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MaxLength(500)
  description?: string;
}

class UpdateCourseDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Name cannot be empty.' })
  @MinLength(2, { message: 'Course Name must be at least 2 characters.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Code cannot be empty.' })
  @IsValidCode({ message: 'Course Code must be 2–32 alphanumeric characters (e.g. COMP).' })
  code?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

@ApiTags('Courses / Departments')
@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get()
  @RequirePermissions('courses:read')
  list(@CurrentUser() user: AuthenticatedContextUser, @Query('collegeId') collegeId?: string) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      return this.courses.list(user.collegeId || undefined);
    }
    if (user.roleCode === RoleCode.TRAINER && user.trainerId) {
      return this.courses.listForTrainer(user.trainerId, user.collegeId);
    }
    return this.courses.list(collegeId);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('courses:write')
  create(@Body() dto: CreateCourseDto) {
    return this.courses.create(dto);
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('courses:write')
  update(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.courses.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('courses:write')
  remove(@Param('id') id: string) {
    return this.courses.remove(id);
  }
}
