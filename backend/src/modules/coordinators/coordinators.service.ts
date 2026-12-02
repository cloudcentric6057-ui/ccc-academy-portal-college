import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, RecordStatus, RoleCode } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

@Injectable()
export class CoordinatorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async list(query: { search?: string; collegeId?: string; status?: RecordStatus; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where: Prisma.CoordinatorWhereInput = { deletedAt: null };
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { coordinatorCode: { contains: query.search, mode: 'insensitive' } },
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { salesforceProductionUsername: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.coordinator.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          college: {
            select: {
              id: true,
              name: true,
              code: true,
              _count: { select: { students: { where: { deletedAt: null } }, batches: { where: { deletedAt: null } } } },
            },
          },
        },
      }),
      this.prisma.coordinator.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(id: string) {
    const coord = await this.prisma.coordinator.findFirst({
      where: { id, deletedAt: null },
      include: {
        college: {
          include: {
            batches: { where: { deletedAt: null } },
            students: { where: { deletedAt: null }, take: 50 },
          },
        },
      },
    });
    if (!coord) throw new NotFoundException('Coordinator not found.');
    return coord;
  }

  async create(
    dto: {
      coordinatorCode: string;
      fullName: string;
      email: string;
      mobileNumber: string;
      salesforceProductionUsername: string;
      salesforceUserId?: string;
      collegeId: string;
      accessScope?: Record<string, boolean>;
      status?: RecordStatus;
    },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const email = dto.email.trim().toLowerCase();
    const sfUsername = dto.salesforceProductionUsername.trim().toLowerCase();
    const code = dto.coordinatorCode.trim().toUpperCase();

    const dup = await this.prisma.coordinator.findFirst({
      where: {
        OR: [{ coordinatorCode: code }, { email }, { salesforceProductionUsername: sfUsername }],
        deletedAt: null,
      },
    });
    if (dup) throw new ConflictException('Coordinator code, email, or Salesforce username already exists.');

    const college = await this.prisma.college.findFirst({ where: { id: dto.collegeId, deletedAt: null } });
    if (!college) throw new NotFoundException('College not found.');

    const role = await this.prisma.role.findUnique({ where: { code: RoleCode.COLLEGE_COORDINATOR } });
    if (!role) throw new NotFoundException('COLLEGE_COORDINATOR role is not seeded.');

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

      return tx.coordinator.create({
        data: {
          coordinatorCode: code,
          userId: user.id,
          fullName: dto.fullName.trim(),
          email,
          mobileNumber: dto.mobileNumber.trim(),
          salesforceProductionUsername: sfUsername,
          salesforceUserId: dto.salesforceUserId?.trim() || null,
          collegeId: dto.collegeId,
          accessScope: (dto.accessScope || {
            manageStudents: true,
            manageBatches: true,
            viewReports: true,
          }) as Prisma.InputJsonValue,
          status: dto.status || RecordStatus.ACTIVE,
        },
      });
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COORDINATOR_CREATED',
      collegeId: dto.collegeId,
      metadata: { coordinatorCode: created.coordinatorCode },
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
      collegeId: string;
      accessScope: Record<string, boolean>;
      status: RecordStatus;
    }>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.coordinator.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Coordinator not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const c = await tx.coordinator.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.mobileNumber !== undefined ? { mobileNumber: dto.mobileNumber.trim() } : {}),
          ...(dto.salesforceProductionUsername !== undefined
            ? { salesforceProductionUsername: dto.salesforceProductionUsername.trim().toLowerCase() }
            : {}),
          ...(dto.salesforceUserId !== undefined ? { salesforceUserId: dto.salesforceUserId?.trim() || null } : {}),
          ...(dto.collegeId !== undefined ? { collegeId: dto.collegeId } : {}),
          ...(dto.accessScope !== undefined ? { accessScope: dto.accessScope as Prisma.InputJsonValue } : {}),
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

      if (dto.status === RecordStatus.INACTIVE) {
        await tx.studentSession.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'Coordinator deactivated' },
        });
      }

      return c;
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COORDINATOR_UPDATED',
      collegeId: updated.collegeId,
      metadata: { coordinatorCode: updated.coordinatorCode, status: updated.status },
      ...meta,
    });

    return this.findOne(id);
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.coordinator.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Coordinator not found.');

    await this.prisma.$transaction([
      this.prisma.coordinator.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      }),
      this.prisma.user.update({
        where: { id: existing.userId },
        data: { deletedAt: new Date(), isActive: false },
      }),
      this.prisma.studentSession.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'Coordinator deleted' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COORDINATOR_DELETED',
      collegeId: existing.collegeId,
      ...meta,
    });

    return { ok: true };
  }
}
