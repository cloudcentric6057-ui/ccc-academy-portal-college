import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, RecordStatus, RoleCode } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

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
          batches: {
            where: { deletedAt: null },
            select: { id: true, name: true, code: true, _count: { select: { students: true } } },
          },
          _count: { select: { students: { where: { deletedAt: null } } } },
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
    if (dup) throw new ConflictException('Trainer ID, email, or Salesforce username already exists.');

    const role = await this.prisma.role.findUnique({ where: { code: RoleCode.TRAINER } });
    if (!role) throw new NotFoundException('TRAINER role is not seeded.');

    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) throw new ConflictException('A portal user with this email already exists.');

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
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

      if (dto.status === RecordStatus.INACTIVE) {
        await tx.studentSession.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'Trainer deactivated' },
        });
      }

      return t;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_UPDATED',
      collegeId: updated.collegeId,
      metadata: { trainerId: updated.trainerId, status: updated.status },
      ...meta,
    });

    return this.findOne(id);
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.trainer.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Trainer not found.');

    await this.prisma.$transaction([
      this.prisma.trainer.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      }),
      this.prisma.user.update({
        where: { id: existing.userId },
        data: { deletedAt: new Date(), isActive: false },
      }),
      this.prisma.studentSession.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'Trainer deleted' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'TRAINER_DELETED',
      metadata: { trainerId: existing.trainerId },
      ...meta,
    });

    return { ok: true };
  }
}
