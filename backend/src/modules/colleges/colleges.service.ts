import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

@Injectable()
export class CollegesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async list(query: { search?: string; status?: RecordStatus; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where: Prisma.CollegeWhereInput = { deletedAt: null };

    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { coordinatorName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.college.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: {
              students: { where: { deletedAt: null } },
              batches: { where: { deletedAt: null } },
              trainers: { where: { deletedAt: null } },
              salesforceOrgs: { where: { deletedAt: null } },
            },
          },
        },
      }),
      this.prisma.college.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findOne(id: string) {
    const college = await this.prisma.college.findFirst({
      where: { id, deletedAt: null },
      include: {
        courses: { where: { deletedAt: null }, orderBy: { name: 'asc' } },
        batches: {
          where: { deletedAt: null },
          include: {
            trainer: { select: { id: true, fullName: true, trainerId: true } },
            sandboxOrg: { select: { id: true, name: true, orgId: true, status: true } },
            course: { select: { id: true, name: true, code: true } },
            _count: { select: { students: { where: { deletedAt: null } } } },
          },
          orderBy: { createdAt: 'desc' },
        },
        trainers: { where: { deletedAt: null }, orderBy: { fullName: 'asc' } },
        coordinators: { where: { deletedAt: null }, orderBy: { fullName: 'asc' } },
        salesforceOrgs: { where: { deletedAt: null }, orderBy: { name: 'asc' } },
        students: {
          where: { deletedAt: null },
          include: {
            batch: { select: { id: true, name: true, code: true } },
            assignedSandbox: { select: { id: true, name: true, orgId: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        assignments: {
          where: { isActive: true },
          include: {
            student: { select: { id: true, studentId: true, fullName: true, email: true } },
            salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });
    if (!college) throw new NotFoundException('College not found.');
    return college;
  }

  /**
   * Returns filtered options (courses, batches, trainers, eligible sandboxes) for the Add Student workflow.
   */
  async getFormOptions(id: string) {
    const college = await this.prisma.college.findFirst({ where: { id, deletedAt: null } });
    if (!college) throw new NotFoundException('College not found.');

    const [courses, batches, trainers, sandboxes] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        include: {
          trainer: { select: { id: true, fullName: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.trainer.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.salesforceOrg.findMany({
        where: {
          deletedAt: null,
          orgKind: 'SANDBOX',
          status: RecordStatus.ACTIVE,
          OR: [{ collegeId: id }, { collegeId: null }],
        },
        include: {
          _count: { select: { assignments: { where: { isActive: true } } } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    return { college, courses, batches, trainers, sandboxes };
  }

  async create(
    dto: {
      name: string;
      code: string;
      email: string;
      contactNumber: string;
      address: string;
      coordinatorName: string;
      status?: RecordStatus;
    },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const code = dto.code.trim().toUpperCase();
    const email = dto.email.trim().toLowerCase();

    const dup = await this.prisma.college.findFirst({
      where: { OR: [{ code }, { email }], deletedAt: null },
    });
    if (dup) throw new ConflictException('A college with this code or email already exists.');

    const created = await this.prisma.college.create({
      data: {
        name: dto.name.trim(),
        code,
        email,
        contactNumber: dto.contactNumber.trim(),
        address: dto.address.trim(),
        coordinatorName: dto.coordinatorName.trim(),
        status: dto.status || RecordStatus.ACTIVE,
      },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_CREATED',
      collegeId: created.id,
      metadata: { code: created.code, name: created.name },
      ...meta,
    });

    return created;
  }

  async update(
    id: string,
    dto: Partial<{
      name: string;
      code: string;
      email: string;
      contactNumber: string;
      address: string;
      coordinatorName: string;
      status: RecordStatus;
    }>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.college.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('College not found.');

    const updated = await this.prisma.college.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
        ...(dto.contactNumber !== undefined ? { contactNumber: dto.contactNumber.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() } : {}),
        ...(dto.coordinatorName !== undefined ? { coordinatorName: dto.coordinatorName.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });

    if (dto.status === RecordStatus.INACTIVE) {
      await this.prisma.studentSession.updateMany({
        where: {
          revokedAt: null,
          OR: [{ student: { collegeId: id } }, { user: { coordinatorProfile: { collegeId: id } } }],
        },
        data: { revokedAt: new Date(), revokeReason: 'College deactivated' },
      });
    }

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_UPDATED',
      collegeId: id,
      metadata: { status: updated.status },
      ...meta,
    });

    return updated;
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.college.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('College not found.');

    await this.prisma.$transaction([
      this.prisma.college.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      }),
      this.prisma.studentSession.updateMany({
        where: { revokedAt: null, student: { collegeId: id } },
        data: { revokedAt: new Date(), revokeReason: 'College deleted' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_DELETED',
      collegeId: id,
      ...meta,
    });

    return { ok: true };
  }
}
