import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, RecordStatus, RoleCode } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  assertNoChildRecords,
  ensureParentRecordExists,
  runLockedParentDelete,
} from '../../common/utils/parent-child-guard';
import {
  throwDuplicateFieldError,
  validateAndHashPortalPassword,
} from '../../common/validation/field-validators';

@Injectable()
export class TrainersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async list(query: { search?: string; collegeId?: string; status?: RecordStatus; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where: Prisma.TrainerWhereInput = { deletedAt: null };
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { trainerId: { contains: query.search, mode: 'insensitive' } },
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { salesforceProductionUsername: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.trainer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          college: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, isActive: true, lastLoginAt: true } },
          batches: {
            where: { deletedAt: null },
            select: { id: true, name: true, code: true, _count: { select: { students: true } } },
          },
          _count: {
            select: {
              batches: { where: { deletedAt: null } },
              students: { where: { deletedAt: null } },
            },
          },
        },
      }),
      this.prisma.trainer.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(id: string) {
    const trainer = await this.prisma.trainer.findFirst({
      where: { id, deletedAt: null },
      include: {
        college: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, isActive: true, lastLoginAt: true } },
        batches: {
          where: { deletedAt: null },
          include: {
            college: { select: { id: true, name: true, code: true } },
            sandboxOrg: { select: { id: true, name: true, orgId: true } },
          },
        },
        students: {
          where: { deletedAt: null },
          include: {
            college: { select: { id: true, name: true, code: true } },
            batch: { select: { id: true, name: true, code: true } },
            assignedSandbox: { select: { id: true, name: true, orgId: true } },
          },
        },
      },
    });
    if (!trainer) throw new NotFoundException('Trainer not found.');
    return trainer;
  }

  async create(
    dto: {
      trainerId: string;
      fullName: string;
      email: string;
      mobileNumber: string;
      salesforceProductionUsername: string;
      password: string;
      confirmPassword?: string;
      salesforceUserId?: string;
      collegeId?: string;
      batchIds?: string[];
      status?: RecordStatus;
    },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const email = dto.email.trim().toLowerCase();
    const sfUsername = dto.salesforceProductionUsername.trim().toLowerCase();
    const trainerCode = dto.trainerId.trim().toUpperCase();

    const dup = await this.prisma.trainer.findFirst({
      where: {
        OR: [{ trainerId: trainerCode }, { email }, { salesforceProductionUsername: sfUsername }],
        deletedAt: null,
      },
    });
    if (dup) {
      if (dup.trainerId === trainerCode) throwDuplicateFieldError('trainerId', 'This Trainer ID already exists.');
      if (dup.email === email) throwDuplicateFieldError('email', 'This email address is already registered.');
      throwDuplicateFieldError('salesforceProductionUsername', 'This Salesforce Production Username is already registered.');
    }

    const role = await this.prisma.role.findUnique({ where: { code: RoleCode.TRAINER } });
    if (!role) throw new NotFoundException('TRAINER role is not seeded.');

    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) throwDuplicateFieldError('email', 'This email address is already registered.');

    if (dto.collegeId) {
      await ensureParentRecordExists(this.prisma.college, dto.collegeId, 'college', {}, 'collegeId');
    }
    if (dto.batchIds?.length) {
      const validBatches = await this.prisma.batch.count({
        where: { id: { in: dto.batchIds }, deletedAt: null },
      });
      if (validBatches !== dto.batchIds.length) {
        throw new BadRequestException('One or more selected batches do not exist or have been deleted.');
      }
    }

    const passwordHash = await validateAndHashPortalPassword(dto.password, dto.confirmPassword);
    const now = new Date();

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          roleId: role.id,
          salesforceUsername: sfUsername,
          salesforceUserId: dto.salesforceUserId?.trim() || null,
          isActive: (dto.status || RecordStatus.ACTIVE) === RecordStatus.ACTIVE,
        },
      });

      const trainer = await tx.trainer.create({
        data: {
          trainerId: trainerCode,
          userId: user.id,
          fullName: dto.fullName.trim(),
          email,
          mobileNumber: dto.mobileNumber.trim(),
          salesforceProductionUsername: sfUsername,
          salesforceUserId: dto.salesforceUserId?.trim() || null,
          collegeId: dto.collegeId || null,
          status: dto.status || RecordStatus.ACTIVE,
          passwordUpdatedAt: now,
        },
      });

      if (dto.batchIds?.length) {
        await tx.batch.updateMany({
          where: { id: { in: dto.batchIds }, deletedAt: null },
          data: { trainerId: trainer.id },
        });
      }

      return trainer;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_CREATED',
      collegeId: dto.collegeId || null,
      metadata: { trainerId: created.trainerId, fullName: created.fullName },
      ...meta,
    });

    return this.findOne(created.id);
  }

  async update(
    id: string,
    dto: Partial<{
      fullName: string;
      email: string;
      mobileNumber: string;
      salesforceProductionUsername: string;
      password: string;
      confirmPassword: string;
      salesforceUserId: string;
      collegeId: string | null;
      batchIds: string[];
      status: RecordStatus;
    }>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.trainer.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Trainer not found.');

    const nextEmail = dto.email !== undefined ? dto.email.trim().toLowerCase() : undefined;
    const nextSfUser =
      dto.salesforceProductionUsername !== undefined ? dto.salesforceProductionUsername.trim().toLowerCase() : undefined;
    if (nextEmail || nextSfUser) {
      const orClauses: Prisma.TrainerWhereInput[] = [];
      if (nextEmail) orClauses.push({ email: nextEmail });
      if (nextSfUser) orClauses.push({ salesforceProductionUsername: nextSfUser });
      const dup = await this.prisma.trainer.findFirst({
        where: { id: { not: id }, deletedAt: null, OR: orClauses },
      });
      if (dup) {
        if (nextEmail && dup.email === nextEmail) throwDuplicateFieldError('email', 'This email address is already registered.');
        throwDuplicateFieldError('salesforceProductionUsername', 'This Salesforce Production Username is already registered.');
      }
      if (nextEmail) {
        const dupUser = await this.prisma.user.findFirst({ where: { id: { not: existing.userId }, email: nextEmail } });
        if (dupUser) throwDuplicateFieldError('email', 'This email address is already registered.');
      }
    }

    if (dto.collegeId) {
      await ensureParentRecordExists(this.prisma.college, dto.collegeId, 'college', {}, 'collegeId');
    }
    if (dto.batchIds?.length) {
      const validBatches = await this.prisma.batch.count({
        where: { id: { in: dto.batchIds }, deletedAt: null },
      });
      if (validBatches !== dto.batchIds.length) {
        throw new BadRequestException('One or more selected batches do not exist or have been deleted.');
      }
    }

    const nextPasswordHash = dto.password
      ? await validateAndHashPortalPassword(dto.password, dto.confirmPassword)
      : undefined;
    const passwordChangedAt = nextPasswordHash ? new Date() : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const t = await tx.trainer.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.mobileNumber !== undefined ? { mobileNumber: dto.mobileNumber.trim() } : {}),
          ...(dto.salesforceProductionUsername !== undefined
            ? { salesforceProductionUsername: dto.salesforceProductionUsername.trim().toLowerCase() }
            : {}),
          ...(dto.salesforceUserId !== undefined ? { salesforceUserId: dto.salesforceUserId?.trim() || null } : {}),
          ...(dto.collegeId !== undefined ? { collegeId: dto.collegeId || null } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(passwordChangedAt ? { passwordUpdatedAt: passwordChangedAt } : {}),
        },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.salesforceProductionUsername !== undefined
            ? { salesforceUsername: dto.salesforceProductionUsername.trim().toLowerCase() }
            : {}),
          ...(dto.salesforceUserId !== undefined ? { salesforceUserId: dto.salesforceUserId?.trim() || null } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          ...(dto.status !== undefined ? { isActive: dto.status === RecordStatus.ACTIVE } : {}),
        },
      });

      if (dto.batchIds !== undefined) {
        await tx.batch.updateMany({ where: { trainerId: id }, data: { trainerId: null } });
        if (dto.batchIds.length) {
          await tx.batch.updateMany({
            where: { id: { in: dto.batchIds }, deletedAt: null },
            data: { trainerId: id },
          });
        }
      }

      if (dto.status === RecordStatus.INACTIVE || nextPasswordHash) {
        await tx.studentSession.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: {
            revokedAt: new Date(),
            revokeReason: dto.status === RecordStatus.INACTIVE ? 'Trainer deactivated' : 'Trainer password reset',
          },
        });
      }

      return t;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_UPDATED',
      collegeId: updated.collegeId,
      metadata: {
        trainerId: updated.trainerId,
        status: updated.status,
        passwordUpdated: Boolean(nextPasswordHash),
      },
      ...meta,
    });

    return this.findOne(id);
  }

  async resetPassword(
    id: string,
    password: string,
    confirmPassword: string | undefined,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.trainer.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Trainer not found.');

    const passwordHash = await validateAndHashPortalPassword(password, confirmPassword);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: existing.userId },
        data: { passwordHash },
      }),
      this.prisma.trainer.update({
        where: { id },
        data: { passwordUpdatedAt: now },
      }),
      this.prisma.studentSession.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'Password reset by administrator' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_PASSWORD_RESET',
      collegeId: existing.collegeId,
      metadata: { trainerId: existing.trainerId },
      ...meta,
    });

    return { ok: true, id: existing.id, passwordUpdatedAt: now };
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await runLockedParentDelete(this.prisma, 'trainers', id, async (tx) => {
      const trainer = await tx.trainer.findFirst({ where: { id, deletedAt: null } });
      if (!trainer) throw new NotFoundException('Trainer not found.');

      const [batches, students] = await Promise.all([
        tx.batch.findMany({
          where: { trainerId: id, deletedAt: null },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        }),
        tx.student.findMany({
          where: { trainerId: id, deletedAt: null },
          select: { id: true, fullName: true, studentId: true },
          orderBy: { fullName: 'asc' },
        }),
      ]);

      assertNoChildRecords('Trainer', [
        { entityType: 'Batch', rows: batches, formatName: (b) => `${b.name} (${b.code})` },
        { entityType: 'Student', rows: students, formatName: (s) => `${s.fullName} (${s.studentId})` },
      ]);

      await tx.trainer.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      });
      await tx.user.update({
        where: { id: trainer.userId },
        data: { deletedAt: new Date(), isActive: false },
      });
      await tx.studentSession.updateMany({
        where: { userId: trainer.userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'Trainer deleted' },
      });
      return trainer;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_DELETED',
      metadata: { trainerId: existing.trainerId },
      ...meta,
    });

    return { ok: true };
  }
}
