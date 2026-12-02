import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  list(collegeId?: string) {
    return this.prisma.course.findMany({
      where: { deletedAt: null, ...(collegeId ? { collegeId } : {}) },
      include: { college: { select: { id: true, name: true, code: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async create(dto: { collegeId: string; name: string; code: string; description?: string }) {
    const code = dto.code.trim().toUpperCase();
    const dup = await this.prisma.course.findFirst({
      where: { collegeId: dto.collegeId, code, deletedAt: null },
    });
    if (dup) throw new ConflictException('Course code already exists for this college.');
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

  async update(id: string, dto: Partial<{ name: string; code: string; description: string; status: RecordStatus }>) {
    const existing = await this.prisma.course.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Course not found.');
    return this.prisma.course.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.prisma.course.update({ where: { id }, data: { deletedAt: new Date(), status: RecordStatus.INACTIVE } });
    return { ok: true };
  }
}
