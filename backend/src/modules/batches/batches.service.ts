import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

@Injectable()
export class BatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async list(query: {
    search?: string;
    collegeId?: string;
    trainerId?: string;
    status?: RecordStatus;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where: Prisma.BatchWhereInput = { deletedAt: null };
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.trainerId) where.trainerId = query.trainerId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.batch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          college: { select: { id: true, name: true, code: true } },
          course: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true, trainerId: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true, status: true } },
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
      }),
      this.prisma.batch.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(id: string) {
    const batch = await this.prisma.batch.findFirst({
      where: { id, deletedAt: null },
      include: {
        college: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, name: true, code: true } },
        trainer: { select: { id: true, fullName: true, trainerId: true, email: true } },
        sandboxOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true, status: true } },
        students: {
          where: { deletedAt: null },
          include: {
            assignedSandbox: { select: { id: true, name: true, orgId: true } },
          },
          orderBy: { fullName: 'asc' },
        },
      },
    });
    if (!batch) throw new NotFoundException('Batch not found.');
    return batch;
  }

  async create(
    dto: {
      name: string;
      code: string;
      collegeId: string;
      courseId?: string;
      trainerId?: string;
      sandboxOrgId?: string;
      startDate: string;
      endDate?: string;
      status?: RecordStatus;
      description?: string;
    },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const code = dto.code.trim().toUpperCase();
    const dup = await this.prisma.batch.findFirst({ where: { code, deletedAt: null } });
    if (dup) throw new ConflictException('Batch code already exists.');

    const college = await this.prisma.college.findFirst({ where: { id: dto.collegeId, deletedAt: null } });
    if (!college) throw new NotFoundException('College not found.');

    if (dto.courseId) {
      const course = await this.prisma.course.findFirst({
        where: { id: dto.courseId, collegeId: dto.collegeId, deletedAt: null },
      });
      if (!course) throw new BadRequestException('Selected course does not belong to the chosen college.');
    }

    const created = await this.prisma.batch.create({
      data: {
        name: dto.name.trim(),
        code,
        collegeId: dto.collegeId,
        courseId: dto.courseId || null,
        trainerId: dto.trainerId || null,
        sandboxOrgId: dto.sandboxOrgId || null,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        status: dto.status || RecordStatus.ACTIVE,
        description: dto.description?.trim() || null,
      },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'BATCH_CREATED',
      collegeId: dto.collegeId,
      sandboxOrgId: dto.sandboxOrgId || null,
      metadata: { batchId: created.id, code: created.code },
      ...meta,
    });

    return this.findOne(created.id);
  }

  async update(
    id: string,
    dto: Partial<{
      name: string;
      code: string;
      courseId: string | null;
      trainerId: string | null;
      sandboxOrgId: string | null;
      startDate: string;
      endDate: string | null;
      status: RecordStatus;
      description: string | null;
    }>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.batch.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Batch not found.');

    const updated = await this.prisma.batch.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.courseId !== undefined ? { courseId: dto.courseId || null } : {}),
        ...(dto.trainerId !== undefined ? { trainerId: dto.trainerId || null } : {}),
        ...(dto.sandboxOrgId !== undefined ? { sandboxOrgId: dto.sandboxOrgId || null } : {}),
        ...(dto.startDate !== undefined ? { startDate: new Date(dto.startDate) } : {}),
        ...(dto.endDate !== undefined ? { endDate: dto.endDate ? new Date(dto.endDate) : null } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
      },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'BATCH_UPDATED',
      collegeId: existing.collegeId,
      metadata: { batchId: updated.id, code: updated.code },
      ...meta,
    });

    return this.findOne(id);
  }

  async assignStudents(batchId: string, studentIds: string[]) {
    const batch = await this.prisma.batch.findFirst({ where: { id: batchId, deletedAt: null } });
    if (!batch) throw new NotFoundException('Batch not found.');

    // Enforce college integrity: students must belong to the batch's college
    const invalid = await this.prisma.student.count({
      where: { id: { in: studentIds }, collegeId: { not: batch.collegeId }, deletedAt: null },
    });
    if (invalid > 0) {
      throw new BadRequestException('All assigned students must belong to the same college as the batch.');
    }

    await this.prisma.student.updateMany({
      where: { id: { in: studentIds }, collegeId: batch.collegeId, deletedAt: null },
      data: { batchId, ...(batch.trainerId ? { trainerId: batch.trainerId } : {}) },
    });

    return this.findOne(batchId);
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.batch.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Batch not found.');

    await this.prisma.batch.update({
      where: { id },
      data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'BATCH_DELETED',
      collegeId: existing.collegeId,
      metadata: { code: existing.code },
      ...meta,
    });

    return { ok: true };
  }
}
