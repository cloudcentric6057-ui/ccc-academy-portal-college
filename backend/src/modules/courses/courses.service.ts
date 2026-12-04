import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertNoChildRecords,
  ensureParentRecordExists,
  runLockedParentDelete,
} from '../../common/utils/parent-child-guard';
import { throwDuplicateFieldError } from '../../common/validation/field-validators';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  list(collegeId?: string) {
    return this.prisma.course.findMany({
      where: { deletedAt: null, ...(collegeId ? { collegeId } : {}) },
      include: {
        college: { select: { id: true, name: true, code: true } },
        _count: {
          select: {
            batches: { where: { deletedAt: null } },
            students: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  listForTrainer(trainerId: string, collegeId?: string | null) {
    return this.prisma.course.findMany({
      where: {
        deletedAt: null,
        OR: [
          { batches: { some: { trainerId, deletedAt: null } } },
          ...(collegeId ? [{ collegeId }] : []),
        ],
      },
      include: {
        college: { select: { id: true, name: true, code: true } },
        _count: {
          select: {
            batches: { where: { deletedAt: null } },
            students: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(dto: { collegeId: string; name: string; code: string; description?: string }) {
    await ensureParentRecordExists(this.prisma.college, dto.collegeId, 'college', {}, 'collegeId');
    const code = dto.code.trim().toUpperCase();
    const dup = await this.prisma.course.findFirst({
      where: { collegeId: dto.collegeId, code, deletedAt: null },
    });
    if (dup) throwDuplicateFieldError('code', 'This Course Code already exists for this college.');
    return this.prisma.course.create({
      data: {
        collegeId: dto.collegeId,
        name: dto.name.trim(),
        code,
        description: dto.description?.trim(),
        status: RecordStatus.ACTIVE,
      },
    });
  }

  async update(
    id: string,
    dto: Partial<{ collegeId: string; name: string; code: string; description: string; status: RecordStatus }>,
  ) {
    const existing = await this.prisma.course.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Course not found.');
    const targetCollegeId = dto.collegeId ?? existing.collegeId;
    if (dto.collegeId) {
      await ensureParentRecordExists(this.prisma.college, dto.collegeId, 'college', {}, 'collegeId');
    }
    if (dto.code !== undefined || dto.collegeId !== undefined) {
      const nextCode = (dto.code ?? existing.code).trim().toUpperCase();
      const dup = await this.prisma.course.findFirst({
        where: { id: { not: id }, collegeId: targetCollegeId, code: nextCode, deletedAt: null },
      });
      if (dup) throwDuplicateFieldError('code', 'This Course Code already exists for this college.');
    }
    return this.prisma.course.update({
      where: { id },
      data: {
        ...(dto.collegeId !== undefined ? { collegeId: targetCollegeId } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async remove(id: string) {
    await runLockedParentDelete(this.prisma, 'courses', id, async (tx) => {
      const existing = await tx.course.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new NotFoundException('Course not found.');

      const [batches, students] = await Promise.all([
        tx.batch.findMany({
          where: { courseId: id, deletedAt: null },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        }),
        tx.student.findMany({
          where: { courseId: id, deletedAt: null },
          select: { id: true, fullName: true, studentId: true },
          orderBy: { fullName: 'asc' },
        }),
      ]);

      assertNoChildRecords('Course', [
        { entityType: 'Batch', rows: batches, formatName: (b) => `${b.name} (${b.code})` },
        { entityType: 'Student', rows: students, formatName: (s) => `${s.fullName} (${s.studentId})` },
      ]);

      await tx.course.update({ where: { id }, data: { deletedAt: new Date(), status: RecordStatus.INACTIVE } });
    });
    return { ok: true };
  }
}
