import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '../lib/errors';
import {
  InvitationStatus,
  OrgKind,
  Prisma,
  RecordStatus,
  RoleCode,
  VerificationStatus,
} from '@prisma/client';
import * as ExcelJS from 'exceljs';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../lib/prisma';
import { AuditLogsService } from './audit-logs.service';
import { throwDuplicateFieldError, throwFieldError } from '../validators/field-validators';
import { NotificationsService } from './notifications.service';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
} from './salesforce-verification.service';

export interface CreateStudentInput {
  studentId: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  collegeId: string;
  courseId?: string;
  batchId: string;
  trainerId?: string;
  assignedSandboxId?: string;
  salesforceUsername: string;
  salesforceEmail?: string;
  salesforceUserId?: string;
  enrollmentDate?: string;
  status?: RecordStatus;
  portalPassword?: string;
}

export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
    private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  async list(query: {
    search?: string;
    collegeId?: string;
    batchId?: string;
    trainerId?: string;
    sandboxOrgId?: string;
    status?: RecordStatus;
    verificationStatus?: VerificationStatus;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where: Prisma.StudentWhereInput = { deletedAt: null };

    const andClauses: Prisma.StudentWhereInput[] = [];
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.batchId) where.batchId = query.batchId;
    if (query.trainerId) {
      andClauses.push({
        OR: [{ trainerId: query.trainerId }, { batch: { trainerId: query.trainerId } }],
      });
    }
    if (query.sandboxOrgId) where.assignedSandboxId = query.sandboxOrgId;
    if (query.status) where.status = query.status;
    if (query.verificationStatus) where.verificationStatus = query.verificationStatus;
    if (query.search) {
      andClauses.push({
        OR: [
          { studentId: { contains: query.search, mode: 'insensitive' } },
          { fullName: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { salesforceUsername: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    if (andClauses.length) where.AND = andClauses;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.student.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          college: { select: { id: true, name: true, code: true, status: true } },
          course: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true, trainerId: true } },
          user: { select: { trailblazerUsername: true } },
          trailheadProfile: {
            select: {
              trailblazerUsername: true,
              profileUrl: true,
              currentRank: true,
              totalPoints: true,
              totalBadges: true,
              totalSuperbadges: true,
              totalTrailsCompleted: true,
              certificationCount: true,
              lastSyncedAt: true,
            },
          },
          assignedSandbox: {
            select: {
              id: true,
              name: true,
              orgId: true,
              instanceUrl: true,
              orgKind: true,
              sandboxType: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.student.count({ where }),
    ]);

    const verMap =
      this.sfVerification && items.length > 0
        ? await this.sfVerification.batchEvaluateStudents(items)
        : new Map<string, SalesforceConnectionStatusDto>();

    const enrichedItems = items.map((s: any) => {
      const ev = verMap.get(s.id) || null;
      return {
        ...s,
        salesforceConnection: ev,
        salesforceVerificationStatus: ev?.status || s.verificationStatus,
        salesforceVerificationLabel: ev?.statusLabel || s.verificationStatus,
        salesforceVerified: ev ? ev.verified : s.verificationStatus === VerificationStatus.VERIFIED,
      };
    });

    return { items: enrichedItems, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(id: string) {
    const student = await this.prisma.student.findFirst({
      where: { id, deletedAt: null },
      include: {
        college: true,
        course: true,
        batch: true,
        trainer: true,
        user: { select: { trailblazerUsername: true } },
        trailheadProfile: {
          select: {
            trailblazerUsername: true,
            profileUrl: true,
            profileImageUrl: true,
            currentRank: true,
            agentblazerStatus: true,
            totalPoints: true,
            totalBadges: true,
            totalSuperbadges: true,
            totalTrailsCompleted: true,
            certificationCount: true,
            lastSyncedAt: true,
          },
        },
        assignedSandbox: {
          include: {
            configuration: {
              select: { apiVersion: true, oauthClientId: true, callbackUrl: true, lastTestedAt: true, lastTestStatus: true },
            },
          },
        },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
            assignedBy: { select: { id: true, fullName: true, email: true } },
          },
        },
        invitations: { orderBy: { createdAt: 'desc' }, take: 5 },
        loginHistory: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { salesforceOrg: { select: { id: true, name: true, orgId: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found.');
    const salesforceConnection = this.sfVerification
      ? await this.sfVerification.resolveForStudent(student.id).catch(() => null)
      : null;
    return {
      ...student,
      salesforceConnection,
      salesforceVerified: salesforceConnection
        ? salesforceConnection.verified
        : student.verificationStatus === VerificationStatus.VERIFIED,
    };
  }

  async create(
    dto: CreateStudentInput,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const studentId = dto.studentId.trim().toUpperCase();
    const email = dto.email.trim().toLowerCase();
    const sfUsername = dto.salesforceUsername.trim().toLowerCase();

    const [dupStudent, dupUser] = await Promise.all([
      this.prisma.student.findFirst({
        where: {
          OR: [{ studentId }, { email }, { salesforceUsername: sfUsername }],
          deletedAt: null,
        },
      }),
      this.prisma.user.findUnique({ where: { email } }),
    ]);
    if (dupStudent) {
      if (dupStudent.studentId === studentId) throwDuplicateFieldError('studentId', 'This Student ID already exists.');
      if (dupStudent.email === email) throwDuplicateFieldError('email', 'This email address is already registered.');
      throwDuplicateFieldError('salesforceUsername', 'This Salesforce Username is already registered.');
    }
    if (dupUser) {
      throwDuplicateFieldError('email', 'This email address is already registered.');
    }

    const college = await this.prisma.college.findFirst({ where: { id: dto.collegeId, deletedAt: null } });
    if (!college) throwFieldError('collegeId', 'Selected college does not exist or has been deleted.');
    if (college.status !== RecordStatus.ACTIVE) {
      throwFieldError('collegeId', 'Cannot enroll a student into an inactive college.');
    }

    const batch = await this.prisma.batch.findFirst({ where: { id: dto.batchId, deletedAt: null } });
    if (!batch || batch.collegeId !== dto.collegeId) {
      throwFieldError('batchId', 'Selected batch does not belong to the chosen college.');
    }

    if (dto.courseId) {
      const course = await this.prisma.course.findFirst({
        where: { id: dto.courseId, collegeId: dto.collegeId, deletedAt: null },
      });
      if (!course) throwFieldError('courseId', 'Selected course does not belong to the chosen college.');
    }

    if (dto.trainerId) {
      const trainer = await this.prisma.trainer.findFirst({
        where: { id: dto.trainerId, deletedAt: null, status: RecordStatus.ACTIVE },
      });
      if (!trainer) throwFieldError('trainerId', 'Selected trainer is inactive or not found.');
    }

    const sandboxId = dto.assignedSandboxId || batch.sandboxOrgId || undefined;
    let resolvedSandboxOrgId: string | null = null;
    let resolvedSandboxName: string | null = null;
    if (sandboxId) {
      const sandbox = await this.prisma.salesforceOrg.findFirst({
        where: { id: sandboxId, deletedAt: null, orgKind: OrgKind.SANDBOX },
        include: { _count: { select: { assignments: { where: { isActive: true } } } } },
      });
      if (!sandbox || sandbox.status !== RecordStatus.ACTIVE) {
        throwFieldError('assignedSandboxId', 'Assigned Salesforce Sandbox is inactive or not found.');
      }
      if (sandbox.collegeId && sandbox.collegeId !== dto.collegeId) {
        throwFieldError('assignedSandboxId', 'Selected Sandbox belongs to a different college.');
      }
      if (sandbox.capacity && sandbox._count.assignments >= sandbox.capacity) {
        throwFieldError(
          'assignedSandboxId',
          `Sandbox "${sandbox.name}" has reached its maximum capacity (${sandbox.capacity}).`,
        );
      }
      resolvedSandboxOrgId = sandbox.orgId;
      resolvedSandboxName = sandbox.name;
    }

    const sfEmail = dto.salesforceEmail?.trim().toLowerCase() || email;
    const passwordHash = dto.portalPassword?.trim() ? await bcrypt.hash(dto.portalPassword.trim(), 12) : null;
    const role = await this.prisma.role.findUnique({ where: { code: RoleCode.STUDENT } });
    if (!role) throw new NotFoundException('STUDENT role is not seeded.');

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
          roleId: role.id,
          salesforceUsername: sfUsername,
          salesforceUserId: dto.salesforceUserId?.trim() || null,
          ...(passwordHash ? { passwordHash } : {}),
          isActive: (dto.status || RecordStatus.ACTIVE) === RecordStatus.ACTIVE,
        },
      });

      const student = await tx.student.create({
        data: {
          studentId,
          userId: user.id,
          fullName: dto.fullName.trim(),
          email,
          mobileNumber: dto.mobileNumber.trim(),
          collegeId: dto.collegeId,
          courseId: dto.courseId || batch.courseId || null,
          batchId: dto.batchId,
          trainerId: dto.trainerId || batch.trainerId || null,
          salesforceUsername: sfUsername,
          salesforceEmail: sfEmail,
          salesforceUserId: dto.salesforceUserId?.trim() || null,
          salesforceOrganizationId: resolvedSandboxOrgId,
          assignedSandboxId: sandboxId || null,
          salesforceSandboxName: resolvedSandboxName,
          verificationStatus: VerificationStatus.INVITED,
          status: dto.status || RecordStatus.ACTIVE,
          enrollmentDate: dto.enrollmentDate ? new Date(dto.enrollmentDate) : new Date(),
        },
      });

      if (sandboxId) {
        await tx.studentSandboxAssignment.create({
          data: {
            studentId: student.id,
            salesforceOrgId: sandboxId,
            collegeId: dto.collegeId,
            batchId: dto.batchId,
            assignedById: actorUserId,
            isActive: true,
          },
        });
      }

      await tx.invitation.create({
        data: {
          studentId: student.id,
          email,
          token: crypto.randomBytes(24).toString('hex'),
          status: InvitationStatus.SENT,
          expiresAt: new Date(Date.now() + 7 * 86400_000),
          createdById: actorUserId,
        },
      });

      return student;
    });

    await this.notifications.create({
      userId: created.userId,
      title: 'Welcome to CloudCentric Academy Portal',
      message: 'Your enrollment has been created. Sign in with your assigned Salesforce Sandbox credentials to verify your account.',
      type: 'ENROLLMENT',
      metadata: { studentId: created.studentId, sandboxId: sandboxId || null },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'STUDENT_CREATED',
      collegeId: dto.collegeId,
      studentId: created.id,
      sandboxOrgId: sandboxId || null,
      metadata: { studentId: created.studentId, salesforceUsername: created.salesforceUsername },
      ...meta,
    });

    return this.findOne(created.id);
  }

  async update(
    id: string,
    dto: Partial<CreateStudentInput>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.student.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Student not found.');

    const targetCollegeId = dto.collegeId ?? existing.collegeId;
    const targetBatchId = dto.batchId ?? existing.batchId;

    if (dto.collegeId) {
      const college = await this.prisma.college.findFirst({ where: { id: dto.collegeId, deletedAt: null } });
      if (!college) throwFieldError('collegeId', 'Selected college does not exist or has been deleted.');
    }

    if (dto.batchId || dto.collegeId) {
      const batch = await this.prisma.batch.findFirst({ where: { id: targetBatchId, deletedAt: null } });
      if (!batch || batch.collegeId !== targetCollegeId) {
        throwFieldError('batchId', 'Selected batch does not belong to the chosen college.');
      }
    }

    if (dto.courseId) {
      const course = await this.prisma.course.findFirst({
        where: { id: dto.courseId, collegeId: targetCollegeId, deletedAt: null },
      });
      if (!course) throwFieldError('courseId', 'Selected course does not belong to the chosen college.');
    }

    if (dto.trainerId) {
      const trainer = await this.prisma.trainer.findFirst({ where: { id: dto.trainerId, deletedAt: null } });
      if (!trainer) throwFieldError('trainerId', 'Selected trainer does not exist or has been deleted.');
    }

    const nextEmail = dto.email !== undefined ? dto.email.trim().toLowerCase() : undefined;
    const nextSfUsername = dto.salesforceUsername !== undefined ? dto.salesforceUsername.trim().toLowerCase() : undefined;

    if (nextEmail || nextSfUsername) {
      const dupOr: Prisma.StudentWhereInput[] = [];
      if (nextEmail) dupOr.push({ email: nextEmail });
      if (nextSfUsername) dupOr.push({ salesforceUsername: nextSfUsername });
      const dupStudent = await this.prisma.student.findFirst({
        where: { id: { not: id }, deletedAt: null, OR: dupOr },
      });
      if (dupStudent) {
        if (nextEmail && dupStudent.email === nextEmail) {
          throwDuplicateFieldError('email', 'This email address is already registered.');
        }
        throwDuplicateFieldError('salesforceUsername', 'This Salesforce Username is already registered.');
      }
      if (nextEmail) {
        const dupUser = await this.prisma.user.findFirst({ where: { id: { not: existing.userId }, email: nextEmail } });
        if (dupUser) throwDuplicateFieldError('email', 'This email address is already registered.');
      }
    }

    const sandboxChanged =
      dto.assignedSandboxId !== undefined && (dto.assignedSandboxId || null) !== (existing.assignedSandboxId || null);

    let newSandbox: { id: string; name: string; orgId: string } | null = null;
    if (sandboxChanged && dto.assignedSandboxId) {
      const sbx = await this.prisma.salesforceOrg.findFirst({
        where: { id: dto.assignedSandboxId, deletedAt: null, orgKind: OrgKind.SANDBOX },
        include: { _count: { select: { assignments: { where: { isActive: true } } } } },
      });
      if (!sbx || sbx.status !== RecordStatus.ACTIVE) {
        throwFieldError('assignedSandboxId', 'Selected Salesforce Sandbox is inactive or not found.');
      }
      if (sbx.collegeId && sbx.collegeId !== targetCollegeId) {
        throwFieldError('assignedSandboxId', 'Selected Sandbox belongs to a different college.');
      }
      if (sbx.capacity && sbx._count.assignments >= sbx.capacity) {
        throwFieldError(
          'assignedSandboxId',
          `Sandbox "${sbx.name}" has reached its maximum capacity (${sbx.capacity}).`,
        );
      }
      newSandbox = { id: sbx.id, name: sbx.name, orgId: sbx.orgId };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const st = await tx.student.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(dto.mobileNumber !== undefined ? { mobileNumber: dto.mobileNumber.trim() } : {}),
          ...(dto.collegeId !== undefined ? { collegeId: dto.collegeId } : {}),
          ...(dto.courseId !== undefined ? { courseId: dto.courseId || null } : {}),
          ...(dto.batchId !== undefined ? { batchId: dto.batchId } : {}),
          ...(dto.trainerId !== undefined ? { trainerId: dto.trainerId || null } : {}),
          ...(nextSfUsername !== undefined ? { salesforceUsername: nextSfUsername } : {}),
          ...(dto.salesforceEmail !== undefined ? { salesforceEmail: dto.salesforceEmail?.trim().toLowerCase() || null } : {}),
          ...(dto.salesforceUserId !== undefined ? { salesforceUserId: dto.salesforceUserId?.trim() || null } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(sandboxChanged
            ? {
                assignedSandboxId: newSandbox?.id || null,
                salesforceOrganizationId: newSandbox?.orgId || null,
                salesforceSandboxName: newSandbox?.name || null,
                verificationStatus: VerificationStatus.PENDING,
              }
            : {}),
        },
      });

      if (sandboxChanged) {
        await tx.studentSandboxAssignment.updateMany({
          where: { studentId: id, isActive: true },
          data: { isActive: false, revokedAt: new Date(), revokeReason: 'Reassigned during student update' },
        });
        if (newSandbox) {
          await tx.studentSandboxAssignment.create({
            data: {
              studentId: id,
              salesforceOrgId: newSandbox.id,
              collegeId: targetCollegeId,
              batchId: targetBatchId,
              assignedById: actorUserId,
              isActive: true,
            },
          });
        }
        await tx.studentSession.updateMany({
          where: { studentId: id, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'Sandbox reassigned' },
        });
        await tx.salesforceOAuthConnection.updateMany({
          where: { userId: existing.userId, isRevoked: false },
          data: { isRevoked: true },
        });
      }

      const nextPasswordHash = dto.portalPassword?.trim() ? await bcrypt.hash(dto.portalPassword.trim(), 12) : undefined;
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(nextSfUsername !== undefined ? { salesforceUsername: nextSfUsername } : {}),
          ...(dto.salesforceUserId !== undefined ? { salesforceUserId: dto.salesforceUserId?.trim() || null } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          ...(dto.status !== undefined ? { isActive: dto.status === RecordStatus.ACTIVE } : {}),
        },
      });

      if (dto.status === RecordStatus.INACTIVE) {
        await tx.studentSession.updateMany({
          where: { studentId: id, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'Student deactivated' },
        });
      }

      return st;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: dto.status === RecordStatus.INACTIVE ? 'STUDENT_DEACTIVATED' : 'STUDENT_UPDATED',
      collegeId: updated.collegeId,
      studentId: id,
      sandboxOrgId: updated.assignedSandboxId,
      metadata: { status: updated.status },
      ...meta,
    });

    return this.findOne(id);
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.student.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Student not found.');

    await this.prisma.$transaction([
      this.prisma.student.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      }),
      this.prisma.user.update({
        where: { id: existing.userId },
        data: { deletedAt: new Date(), isActive: false },
      }),
      this.prisma.studentSession.updateMany({
        where: { studentId: id, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'Student deleted' },
      }),
      this.prisma.studentSandboxAssignment.updateMany({
        where: { studentId: id, isActive: true },
        data: { isActive: false, revokedAt: new Date(), revokeReason: 'Student deleted' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'STUDENT_DELETED',
      collegeId: existing.collegeId,
      studentId: id,
      ...meta,
    });

    return { ok: true };
  }

  async bulkImport(
    file: { fieldname?: string; originalname: string; mimetype: string; buffer: Buffer; size?: number },
    defaults: { collegeId: string; batchId: string; courseId?: string; trainerId?: string; assignedSandboxId?: string },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!file) throw new BadRequestException('Upload a CSV or Excel (.xlsx) file.');

    const rows = await this.parseUploadRows(file);
    if (rows.length < 2) {
      throw new BadRequestException('File must contain a header row and at least one student row.');
    }

    const headers = rows[0].map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, '_'));
    const colIndex = (keys: string[]) => headers.findIndex((h) => keys.includes(h));

    const ixId = colIndex(['student_id', 'studentid', 'id', 'reg_no']);
    const ixName = colIndex(['full_name', 'fullname', 'name']);
    const ixEmail = colIndex(['email', 'email_address']);
    const ixMobile = colIndex(['mobile', 'mobile_number', 'phone']);
    const ixSfUser = colIndex(['salesforce_username', 'sf_username', 'username']);
    const ixSfEmail = colIndex(['salesforce_email', 'sf_email']);

    if (ixName < 0 || ixEmail < 0 || ixSfUser < 0) {
      throw new BadRequestException(
        'File must include columns: full_name (or name), email, and salesforce_username.',
      );
    }

    const imported: string[] = [];
    const errors: Array<{ row: number; reason: string }> = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const fullName = String(row[ixName] || '').trim();
      const email = String(row[ixEmail] || '').trim().toLowerCase();
      const sfUsername = String(row[ixSfUser] || '').trim().toLowerCase();
      const sfEmail = ixSfEmail >= 0 ? String(row[ixSfEmail] || '').trim().toLowerCase() : '';
      const mobileNumber = ixMobile >= 0 ? String(row[ixMobile] || '').trim() : '';
      const rawId = ixId >= 0 ? String(row[ixId] || '').trim() : '';
      const studentId = rawId || `STU-${Date.now().toString().slice(-5)}-${i}`;

      if (!fullName || !email || !sfUsername) {
        errors.push({ row: i + 1, reason: 'Missing required name, email, or salesforce_username' });
        continue;
      }

      try {
        const created = await this.create(
          {
            studentId,
            fullName,
            email,
            mobileNumber: mobileNumber || 'N/A',
            collegeId: defaults.collegeId,
            courseId: defaults.courseId,
            batchId: defaults.batchId,
            trainerId: defaults.trainerId,
            assignedSandboxId: defaults.assignedSandboxId,
            salesforceUsername: sfUsername,
            salesforceEmail: sfEmail || email,
          },
          actorUserId,
          meta,
        );
        imported.push(created.id);
      } catch (e: any) {
        errors.push({ row: i + 1, reason: e.message || 'Validation failed' });
      }
    }

    return { importedCount: imported.length, errorCount: errors.length, errors };
  }

  async exportCsv(query: { collegeId?: string; batchId?: string; sandboxOrgId?: string }) {
    const students = await this.prisma.student.findMany({
      where: {
        deletedAt: null,
        ...(query.collegeId ? { collegeId: query.collegeId } : {}),
        ...(query.batchId ? { batchId: query.batchId } : {}),
        ...(query.sandboxOrgId ? { assignedSandboxId: query.sandboxOrgId } : {}),
      },
      include: {
        college: true,
        course: true,
        batch: true,
        trainer: true,
        assignedSandbox: true,
      },
      orderBy: { fullName: 'asc' },
    });

    const escapeCell = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const header = [
      'Student ID',
      'Full Name',
      'Email',
      'Mobile',
      'College Code',
      'Course',
      'Batch Code',
      'Trainer',
      'Salesforce Username',
      'Salesforce Email',
      'Salesforce User ID',
      'Assigned Sandbox',
      'Sandbox Org ID',
      'Verification Status',
      'Status',
      'Enrollment Date',
      'Last Successful Login',
    ];

    const lines = [
      header.map(escapeCell).join(','),
      ...students.map((s) =>
        [
          s.studentId,
          s.fullName,
          s.email,
          s.mobileNumber,
          s.college.code,
          s.course?.name || '',
          s.batch.code,
          s.trainer?.fullName || '',
          s.salesforceUsername,
          s.salesforceEmail || '',
          s.salesforceUserId || '',
          s.assignedSandbox?.name || s.salesforceSandboxName || '',
          s.assignedSandbox?.orgId || s.salesforceOrganizationId || '',
          s.verificationStatus,
          s.status,
          s.enrollmentDate.toISOString().slice(0, 10),
          s.lastSuccessfulLoginAt ? s.lastSuccessfulLoginAt.toISOString() : '',
        ]
          .map(escapeCell)
          .join(','),
      ),
    ];

    return '\ufeff' + lines.join('\r\n');
  }

  async parseUploadRows(file: { fieldname?: string; originalname: string; mimetype: string; buffer: Buffer; size?: number }): Promise<string[][]> {
    const ext = (file.originalname.split('.').pop() || '').toLowerCase();
    if (ext === 'xlsx' || ext === 'xls') {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(file.buffer as any);
      const sheet = wb.worksheets[0];
      if (!sheet) return [];
      const rows: string[][] = [];
      sheet.eachRow((r) => {
        const vals = (r.values as any[]).slice(1).map((v) => {
          if (v && typeof v === 'object' && 'text' in v) return String(v.text);
          return String(v ?? '');
        });
        rows.push(vals);
      });
      return rows;
    }

    // CSV parsing
    const text = file.buffer.toString('utf8');
    const rows: string[][] = [];
    let row: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') inQ = false;
        else cur += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') {
        row.push(cur);
        cur = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur);
        cur = '';
        if (row.some((x) => x.trim() !== '')) rows.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.some((x) => x.trim() !== '')) rows.push(row);
    return rows;
  }
}
