import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { RecordStatus, RoleCode } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Request, Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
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
import { CoordinatorStudentsService } from './coordinator-students.service';
import { CoordinatorStudentDetailsService } from './coordinator-student-details.service';

class AdminCreateStudentDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student ID is required.' })
  @IsValidCode({ message: 'Student ID must be 2–32 alphanumeric characters (e.g. STU1001).' })
  studentId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Student Name (e.g. Aarav Sharma).' })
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

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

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
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Enrollment date must be a valid date.' })
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus, { message: 'Status must be ACTIVE or INACTIVE.' })
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

class AdminUpdateStudentDto {
  @IsOptional()
  @EmptyToUndefined()
  @IsValidCode({ message: 'Student ID must be 2–32 alphanumeric characters.' })
  studentId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsValidPersonName({ message: 'Please enter a valid Student Name.' })
  fullName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsValidPhone({ message: 'Please enter a valid mobile number.' })
  mobileNumber?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  batchId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  assignedSandboxId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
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
  @EmptyToUndefined()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Enrollment date must be a valid date.' })
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus, { message: 'Status must be ACTIVE or INACTIVE.' })
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

class AdminImportCsvBodyDto {
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  assignedSandboxId?: string;

  @IsOptional()
  @IsString()
  previewOnly?: string;
}

class AdminSyncSalesforceDto {
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  studentIds?: string[];
}

class AdminCertificationDto {
  @IsBoolean()
  certified!: boolean;
}

class AdminCertificateStatusDto {
  @IsBoolean()
  downloaded!: boolean;
}

@ApiTags('Admin Students Management')
@Controller('admin/students')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.TRAINER)
export class AdminStudentsController {
  constructor(
    private readonly coordinatorStudents: CoordinatorStudentsService,
    private readonly studentDetails: CoordinatorStudentDetailsService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
    @Query('salesforceCertified') salesforceCertified?: string,
    @Query('certificateDownloaded') certificateDownloaded?: string,
    @Query('programme') programme?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    return this.coordinatorStudents.list(user, {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
      collegeId,
      batchId,
      search,
      salesforceCertified,
      certificateDownloaded,
      programme,
      sortBy,
      sortOrder,
    });
  }

  @Get('statistics')
  getStatistics(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
  ) {
    return this.coordinatorStudents.getStatistics(user, batchId, collegeId);
  }

  @Get('filters')
  getFilters(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('collegeId') collegeId?: string,
  ) {
    return this.coordinatorStudents.getFilters(user, collegeId);
  }

  @Get('template-csv')
  downloadTemplate(@Res() res: Response) {
    const csv = this.coordinatorStudents.getCsvTemplate();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="student-import-template.csv"',
    );
    res.send(csv);
  }

  @Get('export-csv')
  async exportCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('search') search?: string,
    @Query('salesforceCertified') salesforceCertified?: string,
    @Query('certificateDownloaded') certificateDownloaded?: string,
    @Query('programme') programme?: string,
  ) {
    const csv = await this.coordinatorStudents.exportCsv(user, {
      collegeId,
      batchId,
      search,
      salesforceCertified,
      certificateDownloaded,
      programme,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="admin-students.csv"',
    );
    res.send(csv);
  }

  @Post('import-csv')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const name = (file.originalname || '').toLowerCase();
        if (name.endsWith('.csv') || name.endsWith('.xlsx')) {
          cb(null, true);
        } else {
          cb(new BadRequestException('Only .csv or .xlsx files are supported.'), false);
        }
      },
    }),
  )
  importCsv(
    @CurrentUser() user: AuthenticatedContextUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: AdminImportCsvBodyDto,
    @Req() req: Request,
  ) {
    const previewOnly = String(body?.previewOnly || '').toLowerCase() === 'true';
    return this.coordinatorStudents.importCsv(
      user,
      file,
      {
        collegeId: body?.collegeId || undefined,
        batchId: body?.batchId || undefined,
        courseId: body?.courseId || undefined,
        assignedSandboxId: body?.assignedSandboxId || undefined,
        previewOnly,
      },
      getClientMeta(req),
    );
  }

  @Post('sync-salesforce')
  syncSalesforce(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() body: AdminSyncSalesforceDto,
    @Req() req: Request,
  ) {
    return this.coordinatorStudents.syncWithSalesforce(
      user,
      body || {},
      getClientMeta(req),
    );
  }

  @Get(':id/profile')
  getProfile(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getProfile(user, id);
  }

  @Get(':id/statistics')
  getStudentStatistics(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getStatistics(user, id);
  }

  @Get(':id/trailhead')
  getStudentTrailhead(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getTrailhead(user, id);
  }

  @Get(':id/sandbox-activity')
  getStudentSandboxActivity(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getSandboxActivity(user, id);
  }

  @Get(':id/trailhead-trend')
  getStudentTrailheadTrend(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getTrailheadTrend(user, id);
  }

  @Get(':id/salesforce-records')
  getStudentSalesforceRecords(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.studentDetails.getSalesforceRecords(user, id);
  }

  @Get(':id/salesforce-metadata')
  getStudentSalesforceMetadata(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Query('moduleKey') moduleKey?: string,
  ) {
    return this.studentDetails.getSalesforceMetadata(user, id, moduleKey);
  }

  @Get(':id/attendance')
  getStudentAttendance(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    return this.studentDetails.getAttendance(user, id, limit);
  }

  @Post(':id/sync-salesforce')
  syncSingleStudentSalesforce(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.studentDetails.syncStudentSalesforce(user, id, getClientMeta(req));
  }

  @Put(':id/certification')
  updateStudentCertification(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: AdminCertificationDto,
    @Req() req: Request,
  ) {
    return this.studentDetails.updateCertificationStatus(user, id, dto.certified, getClientMeta(req));
  }

  @Put(':id/certificate-status')
  updateStudentCertificateStatus(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: AdminCertificateStatusDto,
    @Req() req: Request,
  ) {
    return this.studentDetails.updateCertificateDownloadStatus(user, id, dto.downloaded, getClientMeta(req));
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
  ) {
    return this.coordinatorStudents.findOne(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: AdminCreateStudentDto,
    @Req() req: Request,
  ) {
    return this.coordinatorStudents.create(user, dto, getClientMeta(req));
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Body() dto: AdminUpdateStudentDto,
    @Req() req: Request,
  ) {
    return this.coordinatorStudents.update(user, id, dto, getClientMeta(req));
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.coordinatorStudents.remove(user, id, getClientMeta(req));
  }
}
