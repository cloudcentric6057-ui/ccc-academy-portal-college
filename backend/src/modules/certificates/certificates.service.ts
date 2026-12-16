import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { CertificatesEligibilityService } from './certificates-eligibility.service';
import { buildCertificatePdfBuffer } from './certificate-pdf.util';

const DEFAULT_TEMPLATE_CONFIG = {
  institutionName: 'CloudCentric Infotech Pvt. Ltd.',
  academyName: 'CloudCentric Academy',
  title: 'CERTIFICATE OF COMPLETION',
  subtitle: 'THIS IS TO CERTIFY THAT',
  courseTitle: 'Salesforce Industry Elective Training Programme (9 Modules · 45 Sessions · 90 Hours)',
  signatoryName: 'Pradip Kr. Shukla',
  signatoryTitle: 'Director, CloudCentric Infotech Pvt. Ltd.',
  footerText: 'Verify online at CloudCentric Academy Certificate Verification Portal',
  certificateIdPrefix: 'CCC',
};

function generateCertificateCode(prefix: string, studentCode: string): string {
  const year = new Date().getUTCFullYear();
  const cleanStu = String(studentCode || 'STU').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return `${prefix}-${year}-${cleanStu}`;
}

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly eligibilityService: CertificatesEligibilityService,
  ) {}

  private async resolveTemplate(programmeId?: string | null) {
    if (this.prisma.certificateTemplate?.findFirst) {
      const custom = await this.prisma.certificateTemplate
        .findFirst({
          where: {
            isActive: true,
            OR: [
              ...(programmeId ? [{ programmeId }] : []),
              { programmeId: null },
            ],
          },
          orderBy: { programmeId: 'desc' },
        })
        .catch(() => null);

      if (custom) {
        return {
          id: custom.id,
          templateName: custom.templateName,
          logoPath: custom.logoPath || null,
          signaturePath: custom.signaturePath || null,
          config: {
            ...DEFAULT_TEMPLATE_CONFIG,
            ...(typeof custom.templateConfiguration === 'object' && custom.templateConfiguration
              ? (custom.templateConfiguration as Record<string, any>)
              : {}),
          },
        };
      }
    }

    return {
      id: null,
      templateName: 'Default Academy Completion Certificate',
      logoPath: null,
      signaturePath: null,
      config: DEFAULT_TEMPLATE_CONFIG,
    };
  }

  private async syncStudentCertificateRecord(
    evalResult: Awaited<ReturnType<CertificatesEligibilityService['evaluateStudentEligibility']>>,
    templateId: string | null,
    idPrefix: string,
  ) {
    const code = generateCertificateCode(idPrefix, evalResult.student.studentCode);
    const derivedEligibility = evalResult.eligibility.allMandatoryMet ? 'ELIGIBLE' : 'IN_PROGRESS';
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const verificationUrl = `${frontendBase}/verify-certificate/${encodeURIComponent(code)}`;

    if (!this.prisma.studentCertificate?.findUnique) {
      return {
        certificateId: code,
        certificateStatus: derivedEligibility,
        eligibilityStatus: derivedEligibility,
        issueDate: null,
        verificationUrl,
        requestedAt: null,
        approvedAt: null,
        rejectionReason: null,
        revokeReason: null,
      };
    }

    const existing = await this.prisma.studentCertificate
      .findUnique({ where: { studentId: evalResult.student.id } })
      .catch(() => null);

    if (!existing) {
      return this.prisma.studentCertificate
        .create({
          data: {
            studentId: evalResult.student.id,
            programmeId: evalResult.student.programmeId,
            batchId: evalResult.student.batchId,
            certificateId: code,
            certificateStatus: derivedEligibility,
            eligibilityStatus: derivedEligibility,
            templateId,
            verificationUrl,
          },
        })
        .catch(() => ({
          certificateId: code,
          certificateStatus: derivedEligibility,
          eligibilityStatus: derivedEligibility,
          issueDate: null,
          verificationUrl,
          requestedAt: null,
          approvedAt: null,
          rejectionReason: null,
          revokeReason: null,
        }));
    }

    // Do not overwrite terminal or administrative workflow states when criteria recalculate
    const nextCertStatus =
      existing.certificateStatus === 'ISSUED' ||
      existing.certificateStatus === 'APPROVED' ||
      existing.certificateStatus === 'PENDING_VERIFICATION' ||
      existing.certificateStatus === 'REJECTED' ||
      existing.certificateStatus === 'REVOKED'
        ? existing.certificateStatus
        : derivedEligibility;

    return this.prisma.studentCertificate
      .update({
        where: { id: existing.id },
        data: {
          eligibilityStatus: derivedEligibility,
          certificateStatus: nextCertStatus,
          verificationUrl: existing.verificationUrl || verificationUrl,
          ...(templateId ? { templateId } : {}),
        },
      })
      .catch(() => existing);
  }

  async getStudentCertificateOverview(user: AuthenticatedContextUser) {
    const evalResult = await this.eligibilityService.evaluateStudentEligibility(user);
    const template = await this.resolveTemplate(evalResult.student.programmeId);
    const certRecord = await this.syncStudentCertificateRecord(
      evalResult,
      template.id,
      template.config.certificateIdPrefix || 'CCC',
    );

    const status = certRecord.certificateStatus;
    const isUnlocked = status === 'ISSUED' || status === 'APPROVED';

    return {
      student: evalResult.student,
      salesforceConnection: (evalResult as any).salesforceConnection || null,
      attendance: evalResult.attendance,
      training: evalResult.training,
      trailhead: evalResult.trailhead,
      assessment: evalResult.assessment,
      eligibility: evalResult.eligibility,
      certificate: {
        certificateId: certRecord.certificateId,
        certificateStatus: status,
        eligibilityStatus: certRecord.eligibilityStatus,
        isUnlocked,
        canRequest: status === 'ELIGIBLE',
        canDownload: isUnlocked,
        issueDate: certRecord.issueDate ? new Date(certRecord.issueDate).toISOString() : null,
        requestedAt: certRecord.requestedAt ? new Date(certRecord.requestedAt).toISOString() : null,
        approvedAt: certRecord.approvedAt ? new Date(certRecord.approvedAt).toISOString() : null,
        rejectionReason: certRecord.rejectionReason || null,
        revokeReason: certRecord.revokeReason || null,
        verificationUrl: certRecord.verificationUrl,
        downloadUrl: isUnlocked ? '/api/student/certificate/download' : null,
      },
      template,
    };
  }

  async requestCertificate(
    user: AuthenticatedContextUser,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const overview = await this.getStudentCertificateOverview(user);
    const status = overview.certificate.certificateStatus;

    if (status === 'ISSUED' || status === 'APPROVED') {
      return overview;
    }
    if (status === 'PENDING_VERIFICATION') {
      return overview;
    }
    if (!overview.eligibility.allMandatoryMet) {
      throw new BadRequestException(
        'Cannot request certificate until all mandatory eligibility requirements are satisfied.',
      );
    }

    const now = new Date();
    await this.prisma.studentCertificate.update({
      where: { studentId: overview.student.id },
      data: {
        certificateStatus: 'PENDING_VERIFICATION',
        requestedAt: now,
        rejectionReason: null,
      },
    });

    await this.auditLogs.logAction({
      userId: user.userId,
      studentId: overview.student.id,
      action: 'CERTIFICATE_REQUESTED',
      metadata: { certificateId: overview.certificate.certificateId },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return this.getStudentCertificateOverview(user);
  }

  async downloadCertificatePdf(user: AuthenticatedContextUser) {
    const overview = await this.getStudentCertificateOverview(user);
    const status = overview.certificate.certificateStatus;

    if (status !== 'ISSUED' && status !== 'APPROVED') {
      throw new ForbiddenException(
        'Certificate download is locked until all requirements are met and the certificate is approved/issued.',
      );
    }

    const issueDateLabel = overview.certificate.issueDate
      ? new Intl.DateTimeFormat('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(new Date(overview.certificate.issueDate))
      : new Intl.DateTimeFormat('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(new Date());

    const cfg = overview.template.config;
    const buffer = buildCertificatePdfBuffer({
      certificateId: overview.certificate.certificateId,
      studentName: overview.student.fullName,
      registrationNo: overview.student.studentCode,
      collegeName: overview.student.collegeName,
      programmeName: overview.student.programmeName,
      courseTitle: cfg.courseTitle || overview.student.programmeName,
      batchCode: overview.student.batchCode,
      institutionName: cfg.institutionName || 'CloudCentric Infotech Pvt. Ltd.',
      signatoryName: cfg.signatoryName || 'Pradip Kr. Shukla',
      signatoryTitle: cfg.signatoryTitle || 'Director, CloudCentric Infotech Pvt. Ltd.',
      issueDateLabel,
      verificationUrl: overview.certificate.verificationUrl || '',
      attendanceLabel:
        overview.attendance.attendancePct !== null
          ? `Attendance: ${overview.attendance.attendancePct}%`
          : undefined,
    });

    return {
      fileName: `certificate-${overview.certificate.certificateId}.pdf`,
      buffer,
    };
  }

  async verifyPublicCertificate(certificateId: string) {
    const cleanId = String(certificateId || '').trim();
    if (!cleanId) {
      return { valid: false, status: 'NOT_FOUND', certificateId: '', message: 'Certificate ID is required.' };
    }

    const record = await this.prisma.studentCertificate.findUnique({
      where: { certificateId: cleanId },
      include: {
        student: { select: { fullName: true, college: { select: { name: true } } } },
        programme: { select: { name: true } },
        batch: { select: { code: true, name: true } },
      },
    });

    if (!record) {
      return {
        valid: false,
        status: 'NOT_FOUND',
        certificateId: cleanId,
        message: 'No issued certificate matches this Certificate ID.',
      };
    }

    if (record.certificateStatus === 'REVOKED') {
      return {
        valid: false,
        status: 'REVOKED',
        certificateId: record.certificateId,
        studentName: record.student?.fullName,
        programmeName: record.programme?.name || 'Salesforce Industry Elective Training Programme',
        institutionName: 'CloudCentric Academy',
        issueDate: record.issueDate ? record.issueDate.toISOString() : null,
        revokeReason: record.revokeReason || 'Revoked by issuing authority.',
        message: 'This certificate has been revoked by CloudCentric Academy.',
      };
    }

    if (record.expiryDate && record.expiryDate.getTime() < Date.now()) {
      return {
        valid: false,
        status: 'EXPIRED',
        certificateId: record.certificateId,
        studentName: record.student?.fullName,
        programmeName: record.programme?.name || 'Salesforce Industry Elective Training Programme',
        institutionName: 'CloudCentric Academy',
        issueDate: record.issueDate ? record.issueDate.toISOString() : null,
        expiryDate: record.expiryDate.toISOString(),
        message: 'This certificate has expired.',
      };
    }

    if (record.certificateStatus !== 'ISSUED' && record.certificateStatus !== 'APPROVED') {
      return {
        valid: false,
        status: 'NOT_ISSUED',
        certificateId: record.certificateId,
        message: 'This certificate has not been officially issued yet.',
      };
    }

    return {
      valid: true,
      status: 'ISSUED',
      certificateId: record.certificateId,
      studentName: record.student?.fullName,
      collegeName: record.student?.college?.name || null,
      batchCode: record.batch?.code || null,
      programmeName: record.programme?.name || 'Salesforce Industry Elective Training Programme',
      institutionName: 'CloudCentric Academy',
      issueDate: record.issueDate ? record.issueDate.toISOString() : record.approvedAt?.toISOString() || null,
      message: 'Verified authentic credential issued by CloudCentric Academy.',
    };
  }

  async adminApproveAndIssue(
    studentId: string,
    adminUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.studentCertificate.findUnique({
      where: { studentId },
    });
    if (!existing) {
      throw new NotFoundException('Student certificate record not found. Evaluate eligibility first.');
    }

    const now = new Date();
    const updated = await this.prisma.studentCertificate.update({
      where: { id: existing.id },
      data: {
        certificateStatus: 'ISSUED',
        eligibilityStatus: 'ELIGIBLE',
        approvedBy: adminUserId,
        approvedAt: now,
        issueDate: existing.issueDate || now,
        rejectionReason: null,
        revokeReason: null,
        pdfFilePath: `/api/student/certificate/download`,
      },
    });

    await this.auditLogs.logAction({
      userId: adminUserId,
      studentId,
      action: 'CERTIFICATE_ISSUED',
      metadata: { certificateId: updated.certificateId },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  async adminReject(
    studentId: string,
    reason: string,
    adminUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.studentCertificate.findUnique({ where: { studentId } });
    if (!existing) throw new NotFoundException('Student certificate record not found.');

    const updated = await this.prisma.studentCertificate.update({
      where: { id: existing.id },
      data: {
        certificateStatus: 'REJECTED',
        rejectionReason: String(reason || 'Certificate request rejected.').trim(),
      },
    });

    await this.auditLogs.logAction({
      userId: adminUserId,
      studentId,
      action: 'CERTIFICATE_REJECTED',
      metadata: { certificateId: updated.certificateId, reason },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  async adminRevoke(
    certificateId: string,
    reason: string,
    adminUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.studentCertificate.findUnique({ where: { certificateId } });
    if (!existing) throw new NotFoundException('Certificate not found.');

    const updated = await this.prisma.studentCertificate.update({
      where: { id: existing.id },
      data: {
        certificateStatus: 'REVOKED',
        revokeReason: String(reason || 'Revoked by administrator.').trim(),
      },
    });

    await this.auditLogs.logAction({
      userId: adminUserId,
      studentId: existing.studentId,
      action: 'CERTIFICATE_REVOKED',
      metadata: { certificateId, reason },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  async adminUpsertTemplate(dto: {
    id?: string;
    programmeId?: string | null;
    templateName: string;
    templateConfiguration: Record<string, any>;
    logoPath?: string | null;
    signaturePath?: string | null;
  }) {
    if (dto.id) {
      return this.prisma.certificateTemplate.update({
        where: { id: dto.id },
        data: {
          programmeId: dto.programmeId ?? undefined,
          templateName: dto.templateName,
          templateConfiguration: dto.templateConfiguration,
          logoPath: dto.logoPath ?? undefined,
          signaturePath: dto.signaturePath ?? undefined,
        },
      });
    }
    return this.prisma.certificateTemplate.create({
      data: {
        programmeId: dto.programmeId || null,
        templateName: dto.templateName,
        templateConfiguration: dto.templateConfiguration,
        logoPath: dto.logoPath || null,
        signaturePath: dto.signaturePath || null,
        isActive: true,
      },
    });
  }

  async adminUpsertRequirement(dto: {
    id?: string;
    programmeId?: string | null;
    requirementName: string;
    requirementType: string;
    description?: string | null;
    minimumValue: number;
    unitLabel?: string;
    isMandatory?: boolean;
    displayOrder?: number;
  }) {
    if (dto.id) {
      return this.prisma.certificateRequirement.update({
        where: { id: dto.id },
        data: {
          programmeId: dto.programmeId ?? undefined,
          requirementName: dto.requirementName,
          requirementType: dto.requirementType,
          description: dto.description ?? undefined,
          minimumValue: dto.minimumValue,
          unitLabel: dto.unitLabel ?? undefined,
          isMandatory: dto.isMandatory ?? undefined,
          displayOrder: dto.displayOrder ?? undefined,
        },
      });
    }
    return this.prisma.certificateRequirement.create({
      data: {
        programmeId: dto.programmeId || null,
        requirementName: dto.requirementName,
        requirementType: dto.requirementType,
        description: dto.description || null,
        minimumValue: dto.minimumValue,
        unitLabel: dto.unitLabel || '%',
        isMandatory: dto.isMandatory !== false,
        displayOrder: dto.displayOrder ?? 1,
      },
    });
  }
}
