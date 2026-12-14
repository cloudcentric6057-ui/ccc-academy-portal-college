import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { IsBoolean, IsNumber, IsObject, IsOptional, IsString } from 'class-validator';
import { Request, Response } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Public,
  Roles,
} from '../../common/decorators/auth.decorators';
import { StudentSandboxParamGuard } from '../../common/guards/auth.guards';
import { getClientMeta } from '../../common/utils/request-meta';
import { CertificatesService } from './certificates.service';

class RejectReasonDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

class UpsertTemplateDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  programmeId?: string;

  @IsString()
  templateName!: string;

  @IsObject()
  templateConfiguration!: Record<string, any>;

  @IsOptional()
  @IsString()
  logoPath?: string;

  @IsOptional()
  @IsString()
  signaturePath?: string;
}

class UpsertRequirementDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  programmeId?: string;

  @IsString()
  requirementName!: string;

  @IsString()
  requirementType!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  minimumValue!: number;

  @IsOptional()
  @IsString()
  unitLabel?: string;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;
}

@ApiTags('Certificates')
@Controller()
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Get('student/certificate')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getOverview(@CurrentUser() user: AuthenticatedContextUser) {
    return this.certificates.getStudentCertificateOverview(user);
  }

  @Get('student/certificate/eligibility')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async getEligibility(@CurrentUser() user: AuthenticatedContextUser) {
    const overview = await this.certificates.getStudentCertificateOverview(user);
    return overview.eligibility;
  }

  @Get('student/certificate/progress')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async getProgress(@CurrentUser() user: AuthenticatedContextUser) {
    const overview = await this.certificates.getStudentCertificateOverview(user);
    return {
      attendance: overview.attendance,
      training: overview.training,
      trailhead: overview.trailhead,
      assessment: overview.assessment,
    };
  }

  @Get('student/certificate/requirements')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async getRequirements(@CurrentUser() user: AuthenticatedContextUser) {
    const overview = await this.certificates.getStudentCertificateOverview(user);
    return overview.eligibility.requirements;
  }

  @Get('student/certificate/preview')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async getPreview(@CurrentUser() user: AuthenticatedContextUser) {
    const overview = await this.certificates.getStudentCertificateOverview(user);
    return {
      student: overview.student,
      certificate: overview.certificate,
      template: overview.template,
      attendance: overview.attendance,
    };
  }

  @Get('student/certificate/status')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async getStatus(@CurrentUser() user: AuthenticatedContextUser) {
    const overview = await this.certificates.getStudentCertificateOverview(user);
    return overview.certificate;
  }

  @Post('student/certificate/request')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  requestCertificate(
    @CurrentUser() user: AuthenticatedContextUser,
    @Req() req: Request,
  ) {
    return this.certificates.requestCertificate(user, getClientMeta(req));
  }

  @Get('student/certificate/download')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  async downloadCertificate(
    @CurrentUser() user: AuthenticatedContextUser,
    @Res() res: Response,
  ) {
    const { fileName, buffer } = await this.certificates.downloadCertificatePdf(user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  }

  @Public()
  @Get('certificates/verify/:certificateId')
  verifyPublic(@Param('certificateId') certificateId: string) {
    return this.certificates.verifyPublicCertificate(certificateId);
  }

  @Post('admin/certificates/students/:studentId/approve')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  adminApprove(
    @Param('studentId') studentId: string,
    @CurrentUser() admin: AuthenticatedContextUser,
    @Req() req: Request,
  ) {
    return this.certificates.adminApproveAndIssue(studentId, admin.userId, getClientMeta(req));
  }

  @Post('admin/certificates/students/:studentId/reject')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  adminReject(
    @Param('studentId') studentId: string,
    @Body() dto: RejectReasonDto,
    @CurrentUser() admin: AuthenticatedContextUser,
    @Req() req: Request,
  ) {
    return this.certificates.adminReject(studentId, dto.reason || '', admin.userId, getClientMeta(req));
  }

  @Post('admin/certificates/:certificateId/revoke')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  adminRevoke(
    @Param('certificateId') certificateId: string,
    @Body() dto: RejectReasonDto,
    @CurrentUser() admin: AuthenticatedContextUser,
    @Req() req: Request,
  ) {
    return this.certificates.adminRevoke(certificateId, dto.reason || '', admin.userId, getClientMeta(req));
  }

  @Put('admin/certificates/templates')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  upsertTemplate(@Body() dto: UpsertTemplateDto) {
    return this.certificates.adminUpsertTemplate(dto);
  }

  @Put('admin/certificates/requirements')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  upsertRequirement(@Body() dto: UpsertRequirementDto) {
    return this.certificates.adminUpsertRequirement(dto);
  }
}
