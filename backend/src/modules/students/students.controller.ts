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
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiConsumes } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import { RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { StudentsService } from './students.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class CreateStudentDto {
  @IsString()
  studentId!: string;

  @IsString()
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  mobileNumber!: string;

  @IsString()
  collegeId!: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsString()
  batchId!: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  assignedSandboxId?: string;

  @IsString()
  salesforceUsername!: string;

  @IsOptional()
  @IsEmail()
  salesforceEmail?: string;

  @IsOptional()
  @IsString()
  salesforceUserId?: string;

  @IsOptional()
  @IsDateString()
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsString()
  @MinLength(8)
  portalPassword?: string;
}

class UpdateStudentDto {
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
  collegeId?: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  assignedSandboxId?: string;

  @IsOptional()
  @IsString()
  salesforceUsername?: string;

  @IsOptional()
  @IsEmail()
  salesforceEmail?: string;

  @IsOptional()
  @IsString()
  salesforceUserId?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @IsString()
  @MinLength(8)
  portalPassword?: string;
}

class ToggleStudentStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

class BulkImportDefaultsDto {
  @IsString()
  collegeId!: string;

  @IsString()
  batchId!: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  assignedSandboxId?: string;
}

@ApiTags('Students')
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  @RequirePermissions('students:read')
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('sandboxOrgId') sandboxOrgId?: string,
    @Query('status') status?: RecordStatus,
    @Query('verificationStatus') verificationStatus?: VerificationStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    const scopedTrainer = user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : trainerId;
    return this.students.list({
      search,
      collegeId: scopedCollege,
      batchId,
      trainerId: scopedTrainer,
      sandboxOrgId,
      status,
      verificationStatus,
      page,
      limit,
    });
  }

  @Get('export')
  @RequirePermissions('students:read')
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('sandboxOrgId') sandboxOrgId?: string,
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    const csv = await this.students.exportCsv({ collegeId: scopedCollege, batchId, sandboxOrgId });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="students-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  }

  @Get(':id')
  @RequirePermissions('students:read')
  async findOne(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    const st = await this.students.findOne(id);
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && st.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only view students in your college.');
    }
    if (user.roleCode === RoleCode.TRAINER && st.trainerId !== user.trainerId) {
      throw new ForbiddenException('You can only view your assigned students.');
    }
    return st;
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('students:write')
  create(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: CreateStudentDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && dto.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only enroll students in your assigned college.');
    }
    return this.students.create(dto, user.userId, getClientMeta(req));
  }

  @Post('import')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('students:write')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  bulkImport(
    @CurrentUser() user: AuthenticatedContextUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: BulkImportDefaultsDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && dto.collegeId !== user.collegeId) {
      throw new ForbiddenException('You can only import students into your assigned college.');
    }
    return this.students.bulkImport(file, dto, user.userId, getClientMeta(req));
  }

  @Put(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('students:write')
  async update(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      const st = await this.students.findOne(id);
      if (st.collegeId !== user.collegeId) throw new ForbiddenException('Access denied.');
    }
    return this.students.update(id, dto, user.userId, getClientMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR)
  @RequirePermissions('students:write')
  async toggleStatus(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: ToggleStudentStatusDto,
    @Req() req: Request,
  ) {
    if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      const st = await this.students.findOne(id);
      if (st.collegeId !== user.collegeId) throw new ForbiddenException('Access denied.');
    }
    return this.students.update(id, { status: dto.status }, user.userId, getClientMeta(req));
  }

  @Delete(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('students:delete')
  remove(@Param('id') id: string, @CurrentUser('userId') userId: string, @Req() req: Request) {
    return this.students.remove(id, userId, getClientMeta(req));
  }
}
