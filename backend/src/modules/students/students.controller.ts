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
import { IsDateString, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request, Response } from 'express';
import { RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { StudentsService } from './students.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import {
  EmptyToUndefined,
  IsSalesforceUserId,
  IsStrongPassword,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  Trim,
} from '../../common/validation/field-validators';

class CreateStudentDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student ID is required.' })
  @IsValidCode({ message: 'Student ID must be 2–32 alphanumeric characters (e.g. STU1001).' })
  studentId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Student Name (e.g. Rahul Sharma).' })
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
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  assignedSandboxId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Username is required.' })
  salesforceUsername!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: 'Please enter a valid Salesforce email address.' })
  salesforceEmail?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Please enter a valid Enrollment Date.' })
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

class UpdateStudentDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Student Name (e.g. Rahul Sharma).' })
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
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  assignedSandboxId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Username cannot be empty.' })
  salesforceUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: 'Please enter a valid Salesforce email address.' })
  salesforceEmail?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

class ToggleStudentStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

class BulkImportDefaultsDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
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
    if (
      user.roleCode === RoleCode.TRAINER &&
      st.trainerId !== user.trainerId &&
      st.batch?.trainerId !== user.trainerId
    ) {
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
